use base64::{engine::general_purpose::STANDARD as B64, Engine};
use russh::client;
use russh::keys::{load_secret_key, PrivateKeyWithHashAlg};
use russh::ChannelMsg;
use serde::Deserialize;
use std::collections::HashMap;
use std::sync::{Arc, Mutex as StdMutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::{mpsc, Mutex};

use crate::store::{data_dir, secret_get};

pub type Handle = client::Handle<Client>;

pub enum ShellMsg {
    Data(Vec<u8>),
    Resize(u32, u32),
    Close,
}

pub struct Session {
    pub handle: Mutex<Handle>,
    pub tx: mpsc::UnboundedSender<ShellMsg>,
    /// Bağlantı başına bir kez açılan SFTP oturumu (yeniden kullanılır).
    pub sftp: Mutex<Option<Arc<russh_sftp::client::SftpSession>>>,
}

#[derive(Default)]
pub struct Sessions(pub StdMutex<HashMap<String, Arc<Session>>>);

pub fn get(state: &State<'_, Sessions>, sid: &str) -> Result<Arc<Session>, String> {
    state
        .0
        .lock()
        .unwrap()
        .get(sid)
        .cloned()
        .ok_or_else(|| "oturum bulunamadı".to_string())
}

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HostArg {
    pub id: String,
    pub host: String,
    pub port: u16,
    pub user: String,
    pub auth: String,
    pub key_path: Option<String>,
}

/// İlk bağlantıda anahtarı kaydeder (TOFU), değişirse reddeder.
pub struct Client {
    known_hosts: std::path::PathBuf,
    id: String,
    mismatch: Arc<StdMutex<bool>>,
    /// false: ilk görülen sunucu anahtarı kaydedilmez (bağlantı testi iz bırakmaz)
    record: bool,
}

impl client::Handler for Client {
    type Error = russh::Error;

    async fn check_server_key(
        &mut self,
        key: &russh::keys::PublicKey,
    ) -> Result<bool, Self::Error> {
        let fp = key.to_openssh().unwrap_or_default();
        let mut map: HashMap<String, String> = std::fs::read_to_string(&self.known_hosts)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();
        match map.get(&self.id) {
            Some(saved) if *saved == fp => Ok(true),
            Some(_) => {
                *self.mismatch.lock().unwrap() = true;
                Ok(false)
            }
            None if !self.record => Ok(true),
            None => {
                map.insert(self.id.clone(), fp);
                if let Ok(s) = serde_json::to_string_pretty(&map) {
                    let _ = std::fs::write(&self.known_hosts, s);
                }
                Ok(true)
            }
        }
    }
}

/// Sunucuya bağlanıp kimlik doğrular (terminal ve toplu çalıştırma ortak kullanır).
async fn open_handle(app: &AppHandle, host: &HostArg, secret: Option<String>, record: bool) -> Result<Handle, String> {
    let mismatch = Arc::new(StdMutex::new(false));
    let client = Client {
        known_hosts: data_dir(app)?.join("known_hosts.json"),
        id: format!("{}:{}", host.host, host.port),
        mismatch: mismatch.clone(),
        record,
    };
    let config = Arc::new(client::Config {
        keepalive_interval: Some(Duration::from_secs(30)),
        ..Default::default()
    });

    let mut handle = match client::connect(config, (host.host.as_str(), host.port), client).await {
        Ok(h) => h,
        Err(e) => {
            if *mismatch.lock().unwrap() {
                return Err(format!(
                    "[HOSTKEY_CHANGED] Sunucu anahtarı değişti ({}:{}). Olası MITM; kayıtlı anahtarı silmeden bağlanılmaz.",
                    host.host, host.port
                ));
            }
            return Err(format!("Bağlanılamadı: {e}"));
        }
    };

    let mut hint = String::new();
    let ok = if host.auth == "key" {
        let path = host.key_path.clone().ok_or("anahtar yolu boş")?;
        let key = load_secret_key(&path, secret.as_deref()).map_err(|e| format!("Anahtar okunamadı: {e}"))?;
        let hash = handle.best_supported_rsa_hash().await.map_err(err)?.flatten();
        handle
            .authenticate_publickey(&host.user, PrivateKeyWithHashAlg::new(Arc::new(key), hash))
            .await
            .map_err(err)?
            .success()
    } else {
        let pw = secret.unwrap_or_default();
        let r = handle
            .authenticate_password(&host.user, pw.clone())
            .await
            .map_err(|e| format!("Parola gönderilirken hata: {e}"))?;
        if r.success() {
            true
        } else {
            hint = format!("{r:?}");
            // Birçok sunucu (PAM) parolayı yalnız keyboard-interactive ile kabul eder; terminaldeki ssh bunu otomatik dener.
            let mut resp = handle
                .authenticate_keyboard_interactive_start(&host.user, None::<String>)
                .await
                .map_err(|e| format!("keyboard-interactive hatası: {e}"))?;
            let mut ok = false;
            for _ in 0..5 {
                match resp {
                    client::KeyboardInteractiveAuthResponse::Success => {
                        ok = true;
                        break;
                    }
                    client::KeyboardInteractiveAuthResponse::Failure { .. } => break,
                    client::KeyboardInteractiveAuthResponse::InfoRequest { prompts, .. } => {
                        let answers = prompts.iter().map(|_| pw.clone()).collect::<Vec<_>>();
                        resp = handle
                            .authenticate_keyboard_interactive_respond(answers)
                            .await
                            .map_err(err)?;
                    }
                }
            }
            ok
        }
    };
    if !ok {
        return Err(format!(
            "Kimlik doğrulama başarısız (kullanıcı '{}'). Sunucu yanıtı: {}",
            host.user,
            if hint.is_empty() { "-".to_string() } else { hint }
        ));
    }
    Ok(handle)
}

#[tauri::command]
pub async fn ssh_connect(
    app: AppHandle,
    state: State<'_, Sessions>,
    host: HostArg,
    secret: Option<String>,
    cols: u32,
    rows: u32,
) -> Result<String, String> {
    let secret = secret.or_else(|| secret_get(&host.id));
    let handle = open_handle(&app, &host, secret, true).await?;

    let mut channel = handle.channel_open_session().await.map_err(|e| format!("Kanal açılamadı: {e}"))?;
    channel
        .request_pty(true, "xterm-256color", cols, rows, 0, 0, &[])
        .await
        .map_err(|e| format!("PTY istenemedi: {e}"))?;
    channel.request_shell(true).await.map_err(|e| format!("Kabuk başlatılamadı: {e}"))?;

    let sid = uuid::Uuid::new_v4().simple().to_string();
    let (tx, mut rx) = mpsc::unbounded_channel::<ShellMsg>();
    let session = Arc::new(Session { handle: Mutex::new(handle), tx, sftp: Mutex::new(None) });
    state.0.lock().unwrap().insert(sid.clone(), session);

    let ev_data = format!("ssh-data-{sid}");
    let ev_close = format!("ssh-close-{sid}");
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::select! {
                msg = channel.wait() => match msg {
                    Some(ChannelMsg::Data { data }) => {
                        let _ = app.emit(&ev_data, B64.encode(&data[..]));
                    }
                    Some(ChannelMsg::ExtendedData { data, .. }) => {
                        let _ = app.emit(&ev_data, B64.encode(&data[..]));
                    }
                    Some(ChannelMsg::Eof) | Some(ChannelMsg::Close) | None => break,
                    _ => {}
                },
                cmd = rx.recv() => match cmd {
                    Some(ShellMsg::Data(d)) => { let _ = channel.data(&d[..]).await; }
                    Some(ShellMsg::Resize(c, r)) => { let _ = channel.window_change(c, r, 0, 0).await; }
                    Some(ShellMsg::Close) | None => break,
                }
            }
        }
        let _ = channel.close().await;
        let _ = app.emit(&ev_close, ());
    });

    Ok(sid)
}

#[tauri::command]
pub fn ssh_write(state: State<'_, Sessions>, sid: String, data: String) -> Result<(), String> {
    get(&state, &sid)?.tx.send(ShellMsg::Data(data.into_bytes())).map_err(err)
}

#[tauri::command]
pub fn ssh_resize(state: State<'_, Sessions>, sid: String, cols: u32, rows: u32) -> Result<(), String> {
    get(&state, &sid)?.tx.send(ShellMsg::Resize(cols, rows)).map_err(err)
}

#[tauri::command]
pub async fn ssh_disconnect(state: State<'_, Sessions>, sid: String) -> Result<(), String> {
    let s = state.0.lock().unwrap().remove(&sid);
    if let Some(s) = s {
        let _ = s.tx.send(ShellMsg::Close);
        let h = s.handle.lock().await;
        let _ = h.disconnect(russh::Disconnect::ByApplication, "", "en").await;
    }
    Ok(())
}

/// Tek seferlik komut çalıştırır (telemetri için).
#[tauri::command]
pub async fn ssh_exec(state: State<'_, Sessions>, sid: String, command: String) -> Result<String, String> {
    let s = get(&state, &sid)?;
    let mut ch = {
        let h = s.handle.lock().await;
        h.channel_open_session().await.map_err(err)?
    };
    ch.exec(true, command).await.map_err(err)?;
    let mut out = Vec::new();
    let read = async {
        while let Some(m) = ch.wait().await {
            match m {
                ChannelMsg::Data { data } => out.extend_from_slice(&data[..]),
                ChannelMsg::Eof | ChannelMsg::Close => break,
                _ => {}
            }
        }
    };
    tokio::time::timeout(Duration::from_secs(10), read).await.map_err(|_| "zaman aşımı".to_string())?;
    Ok(String::from_utf8_lossy(&out).into_owned())
}

// ---- Toplu komut çalıştırma (snippet'leri birden çok sunucuda, terminalden bağımsız) ----

#[derive(Default)]
pub struct Runs(pub StdMutex<HashMap<String, Arc<tokio::sync::Notify>>>);

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExecResult {
    /// "done" | "timeout" | "cancelled"
    pub status: String,
    pub exit_code: Option<u32>,
}

async fn run_inner(app: &AppHandle, key: &str, host: HostArg, command: String, timeout_secs: u64) -> Result<ExecResult, String> {
    let secret = secret_get(&host.id);
    if host.auth != "key" && secret.is_none() {
        return Err("Parola kayıtlı değil".into());
    }
    let handle = tokio::time::timeout(Duration::from_secs(15), open_handle(app, &host, secret, true))
        .await
        .map_err(|_| "Bağlantı zaman aşımı (15 sn)".to_string())??;
    let mut ch = handle.channel_open_session().await.map_err(|e| format!("Kanal açılamadı: {e}"))?;
    ch.exec(true, command).await.map_err(|e| format!("Komut başlatılamadı: {e}"))?;
    let ev = format!("exec-data-{key}");
    let mut code = None;
    let mut status = "done";
    let sleep = tokio::time::sleep(Duration::from_secs(timeout_secs.max(1)));
    tokio::pin!(sleep);
    loop {
        tokio::select! {
            _ = &mut sleep => { status = "timeout"; break; }
            msg = ch.wait() => match msg {
                Some(ChannelMsg::Data { data }) => { let _ = app.emit(&ev, B64.encode(&data[..])); }
                Some(ChannelMsg::ExtendedData { data, .. }) => { let _ = app.emit(&ev, B64.encode(&data[..])); }
                Some(ChannelMsg::ExitStatus { exit_status }) => { code = Some(exit_status); }
                Some(ChannelMsg::Eof) | Some(ChannelMsg::Close) | None => break,
                _ => {}
            }
        }
    }
    let _ = ch.close().await;
    let _ = handle.disconnect(russh::Disconnect::ByApplication, "", "en").await;
    Ok(ExecResult { status: status.into(), exit_code: code })
}

/// Komutu ayrı bir SSH bağlantısında (PTY'siz) çalıştırır; çıktıyı `exec-data-<key>` olayıyla (base64) akıtır.
#[tauri::command]
pub async fn ssh_run(
    app: AppHandle,
    runs: State<'_, Runs>,
    key: String,
    host: HostArg,
    command: String,
    timeout_secs: u64,
) -> Result<ExecResult, String> {
    let notify = Arc::new(tokio::sync::Notify::new());
    runs.0.lock().unwrap().insert(key.clone(), notify.clone());
    let res = tokio::select! {
        r = run_inner(&app, &key, host, command, timeout_secs) => r,
        _ = notify.notified() => Ok(ExecResult { status: "cancelled".into(), exit_code: None }),
    };
    runs.0.lock().unwrap().remove(&key);
    res
}

#[tauri::command]
pub fn ssh_run_cancel(runs: State<'_, Runs>, key: String) {
    if let Some(n) = runs.0.lock().unwrap().get(&key) {
        n.notify_one();
    }
}

// ---- Dashboard izleme: sunucu başına tek bağlantı, aralıklı kaynak okuma ----

#[derive(Default)]
pub struct Monitors(pub StdMutex<HashMap<String, tauri::async_runtime::JoinHandle<()>>>);

const MON_CMD: &str = "head -1 /proc/stat; cat /proc/loadavg; free -m | awk 'NR==2{print $3\" \"$2}'; df -P / | awk 'NR==2{print $3\" \"$2\" \"$5}'; awk 'NR>2{gsub(\":\",\" \");if($1!=\"lo\"){r+=$2;t+=$10}}END{print r+0\" \"t+0}' /proc/net/dev; nproc; uptime -p 2>/dev/null; (. /etc/os-release 2>/dev/null; echo \"$PRETTY_NAME\")";

async fn exec_once(handle: &Handle, command: &str) -> Result<String, String> {
    let mut ch = handle.channel_open_session().await.map_err(err)?;
    ch.exec(true, command.to_string()).await.map_err(err)?;
    let mut out = Vec::new();
    while let Some(m) = ch.wait().await {
        match m {
            ChannelMsg::Data { data } => out.extend_from_slice(&data[..]),
            ChannelMsg::Eof | ChannelMsg::Close => break,
            _ => {}
        }
    }
    Ok(String::from_utf8_lossy(&out).into_owned())
}

/// Sunucuyu aralıklarla okur; sonuçları `mon-data-<key>` (JSON {out, ms}) ve hataları `mon-err-<key>` olayıyla yollar.
#[tauri::command]
pub fn monitor_start(app: AppHandle, mons: State<'_, Monitors>, key: String, host: HostArg, interval_ms: u64) -> Result<(), String> {
    let secret = secret_get(&host.id);
    if host.auth == "key" {
        if host.key_path.as_deref().unwrap_or("").is_empty() {
            return Err("SSH anahtar yolu yok".into());
        }
    } else if secret.is_none() {
        return Err("Parola kayıtlı değil".into());
    }
    let ev = format!("mon-data-{key}");
    let ev_err = format!("mon-err-{key}");
    let every = Duration::from_millis(interval_ms.clamp(1000, 60000));
    let h = tauri::async_runtime::spawn(async move {
        loop {
            match tokio::time::timeout(Duration::from_secs(15), open_handle(&app, &host, secret.clone(), true)).await {
                Err(_) => { let _ = app.emit(&ev_err, "Bağlantı zaman aşımı"); }
                Ok(Err(e)) => { let _ = app.emit(&ev_err, e); }
                Ok(Ok(handle)) => {
                    loop {
                        let t0 = std::time::Instant::now();
                        match tokio::time::timeout(Duration::from_secs(8), exec_once(&handle, MON_CMD)).await {
                            Ok(Ok(out)) => {
                                let ms = t0.elapsed().as_millis() as u64;
                                let _ = app.emit(&ev, serde_json::json!({ "out": out, "ms": ms }));
                            }
                            Ok(Err(e)) => { let _ = app.emit(&ev_err, e); break; }
                            Err(_) => { let _ = app.emit(&ev_err, "Yanıt zaman aşımı"); break; }
                        }
                        tokio::time::sleep(every).await;
                    }
                    let _ = handle.disconnect(russh::Disconnect::ByApplication, "", "en").await;
                }
            }
            tokio::time::sleep(Duration::from_secs(5)).await;
        }
    });
    if let Some(old) = mons.0.lock().unwrap().insert(key, h) {
        old.abort();
    }
    Ok(())
}

#[tauri::command]
pub fn monitor_stop(mons: State<'_, Monitors>, key: String) {
    if let Some(h) = mons.0.lock().unwrap().remove(&key) {
        h.abort();
    }
}

/// Bağlantıyı dener (bağlan + kimlik doğrula + kapat); hiçbir şey kaydetmez. Dönüş: süre (ms).
#[tauri::command]
pub async fn ssh_test(app: AppHandle, host: HostArg, secret: Option<String>, use_stored: bool) -> Result<u64, String> {
    let secret = if secret.as_deref().unwrap_or("").is_empty() && use_stored { secret_get(&host.id) } else { secret };
    let t0 = std::time::Instant::now();
    let handle = tokio::time::timeout(Duration::from_secs(15), open_handle(&app, &host, secret, false))
        .await
        .map_err(|_| "Bağlantı zaman aşımı (15 sn)".to_string())??;
    let ms = t0.elapsed().as_millis() as u64;
    let _ = handle.disconnect(russh::Disconnect::ByApplication, "", "en").await;
    Ok(ms)
}

#[derive(serde::Serialize)]
pub struct KnownHostInfo {
    pub key: String,
    pub fingerprint: String,
}

fn read_known(app: &AppHandle) -> Result<HashMap<String, String>, String> {
    let p = data_dir(app)?.join("known_hosts.json");
    Ok(std::fs::read_to_string(p).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default())
}

/// Kayıtlı sunucu anahtarlarını (host:port + kısaltılmış SHA256 parmak izi) listeler.
#[tauri::command]
pub fn known_hosts_list(app: AppHandle) -> Result<Vec<KnownHostInfo>, String> {
    let mut v: Vec<KnownHostInfo> = read_known(&app)?
        .into_iter()
        .map(|(key, openssh)| {
            let fingerprint = russh::keys::PublicKey::from_openssh(&openssh)
                .map(|k| k.fingerprint(Default::default()).to_string())
                .unwrap_or_else(|_| "?".into());
            KnownHostInfo { key, fingerprint }
        })
        .collect();
    v.sort_by(|a, b| a.key.cmp(&b.key));
    Ok(v)
}

/// Tek bir kaydı siler; sunucuya sonraki bağlantıda anahtar yeniden güvenilir olarak kaydedilir (TOFU).
#[tauri::command]
pub fn known_hosts_delete(app: AppHandle, key: String) -> Result<(), String> {
    let mut map = read_known(&app)?;
    map.remove(&key);
    let s = serde_json::to_string_pretty(&map).map_err(err)?;
    std::fs::write(data_dir(&app)?.join("known_hosts.json"), s).map_err(err)
}

/// Yedekten gelen sunucu anahtarlarını ekler (replace=true: mevcut liste silinip bunlar konur).
/// Geçerli OpenSSH açık anahtarı olmayan girdiler atlanır; yazılan sayıyı döndürür.
#[tauri::command]
pub fn known_hosts_import(app: AppHandle, entries: HashMap<String, String>, replace: bool) -> Result<usize, String> {
    let mut map = if replace { HashMap::new() } else { read_known(&app)? };
    let mut n = 0;
    for (k, v) in entries {
        if k.len() > 300 || russh::keys::PublicKey::from_openssh(&v).is_err() {
            continue;
        }
        map.insert(k, v);
        n += 1;
    }
    let s = serde_json::to_string_pretty(&map).map_err(err)?;
    std::fs::write(data_dir(&app)?.join("known_hosts.json"), s).map_err(err)?;
    Ok(n)
}
