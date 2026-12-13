//! Yerel terminal: bu bilgisayarda bir kabuğu sahte konsol (Windows'ta ConPTY) içinde çalıştırır.
//! Çıktı, SSH oturumlarıyla aynı olay adlarıyla (`ssh-data-<sid>` / `ssh-close-<sid>`) yayılır; böylece
//! ön yüzdeki terminal bileşeni iki türü aynı şekilde dinler. Ön yüz yol/argüman veremez: kabuk sabit listeden seçilir.
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use portable_pty::{native_pty_system, ChildKiller, CommandBuilder, MasterPty, PtySize};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::sync::{mpsc, Mutex as StdMutex};
use tauri::{AppHandle, Emitter, Manager, State};

struct LocalPty {
    writer: StdMutex<Box<dyn Write + Send>>,
    master: StdMutex<Box<dyn MasterPty + Send>>,
    killer: StdMutex<Box<dyn ChildKiller + Send + Sync>>,
    /// Okuyucuyu başlatan işaret (`local_start`).
    go: StdMutex<mpsc::Sender<()>>,
}

#[derive(Default)]
pub struct LocalSessions(StdMutex<HashMap<String, LocalPty>>);

impl LocalSessions {
    /// Uygulama kapanırken tüm yerel kabukları öldürür (arkada süreç kalmasın).
    pub fn kill_all(&self) {
        let all: Vec<LocalPty> = match self.0.lock() {
            Ok(mut m) => m.drain().map(|(_, v)| v).collect(),
            Err(_) => return,
        };
        for p in all {
            if let Ok(mut k) = p.killer.lock() { let _ = k.kill(); }
        }
    }
}

fn err<E: std::fmt::Display>(e: E) -> String { e.to_string() }

/// PATH içinde çalıştırılabilir dosya arar (yalnız Windows'ta pwsh için).
fn on_path(exe: &str) -> bool {
    std::env::var_os("PATH")
        .map(|p| std::env::split_paths(&p).any(|d| d.join(exe).is_file()))
        .unwrap_or(false)
}

/// Sabit kabuk listesi → (exe, sabit argümanlar). Başka değer reddedilir.
fn resolve_shell(shell: &str) -> Result<(&'static str, &'static [&'static str]), String> {
    #[cfg(windows)]
    {
        match shell {
            "auto" => Ok(if on_path("pwsh.exe") { ("pwsh.exe", &["-NoLogo"]) } else { ("powershell.exe", &["-NoLogo"]) }),
            "powershell" => Ok(("powershell.exe", &["-NoLogo"])),
            "pwsh" => if on_path("pwsh.exe") { Ok(("pwsh.exe", &["-NoLogo"])) } else { Err("PowerShell 7 (pwsh.exe) bulunamadı".into()) },
            "cmd" => Ok(("cmd.exe", &[])),
            _ => Err("geçersiz kabuk".into()),
        }
    }
    #[cfg(not(windows))]
    {
        let _ = on_path;
        match shell {
            "auto" | "powershell" | "pwsh" | "cmd" => Ok(("sh", &[])),
            _ => Err("geçersiz kabuk".into()),
        }
    }
}

#[tauri::command]
pub fn local_open(app: AppHandle, state: State<'_, LocalSessions>, shell: String, cols: u32, rows: u32) -> Result<String, String> {
    let (exe, args) = resolve_shell(&shell)?;
    let pair = native_pty_system()
        .openpty(PtySize { rows: rows.clamp(1, 500) as u16, cols: cols.clamp(1, 1000) as u16, pixel_width: 0, pixel_height: 0 })
        .map_err(err)?;
    let mut cmd = CommandBuilder::new(exe);
    cmd.args(args);
    cmd.env("TERM", "xterm-256color");
    if let Some(home) = std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME")) { cmd.cwd(home); }
    let mut child = pair.slave.spawn_command(cmd).map_err(|e| format!("Kabuk başlatılamadı: {e}"))?;
    drop(pair.slave);
    let killer = child.clone_killer();
    let mut reader = pair.master.try_clone_reader().map_err(err)?;
    let writer = pair.master.take_writer().map_err(err)?;

    let sid = uuid::Uuid::new_v4().simple().to_string();
    let (go_tx, go_rx) = mpsc::channel::<()>();
    state.0.lock().map_err(err)?.insert(sid.clone(), LocalPty {
        writer: StdMutex::new(writer),
        master: StdMutex::new(pair.master),
        killer: StdMutex::new(killer),
        go: StdMutex::new(go_tx),
    });

    // Okuyucu: ConPTY kapanana dek bloklar; ayrı iş parçacığında. Ön yüz dinleyicileri bağlayıp `local_start`
    // diyene dek bekler: ConPTY'nin ilk imleç sorgusu (ESC[6n) ve karşılama çıktısı kaybolmasın.
    let ev_data = format!("ssh-data-{sid}");
    let app_r = app.clone();
    std::thread::spawn(move || {
        let _ = go_rx.recv(); // gönderen düşerse (oturum başlamadan kapandı) hata döner; okuma zaten EOF ile biter
        let mut buf = [0u8; 8192];
        loop {
            match reader.read(&mut buf) {
                Ok(0) | Err(_) => break,
                Ok(n) => { let _ = app_r.emit(&ev_data, B64.encode(&buf[..n])); }
            }
        }
    });

    // Bekleyici: kabuk çıkınca (exit ya da kill) oturumu kaldırır ve kapanış olayını yayar.
    // ConPTY'de okuyucu çocuk bitince kendiliğinden EOF görmeyebilir; bu yüzden kapanışı süreç belirler.
    let ev_close = format!("ssh-close-{sid}");
    let sid_w = sid.clone();
    std::thread::spawn(move || {
        let _ = child.wait();
        std::thread::sleep(std::time::Duration::from_millis(150)); // son çıktı okunabilsin
        if let Some(s) = app.try_state::<LocalSessions>() {
            if let Ok(mut m) = s.0.lock() { m.remove(&sid_w); } // master düşer → okuyucu biter
        }
        let _ = app.emit(&ev_close, ());
    });

    Ok(sid)
}

#[tauri::command]
pub fn local_start(state: State<'_, LocalSessions>, sid: String) -> Result<(), String> {
    let m = state.0.lock().map_err(err)?;
    let p = m.get(&sid).ok_or("yerel oturum yok")?;
    let r = p.go.lock().map_err(err)?.send(()).map_err(err);
    r
}

#[tauri::command]
pub fn local_write(state: State<'_, LocalSessions>, sid: String, data: String) -> Result<(), String> {
    let m = state.0.lock().map_err(err)?;
    let p = m.get(&sid).ok_or("yerel oturum yok")?;
    let mut w = p.writer.lock().map_err(err)?;
    w.write_all(data.as_bytes()).map_err(err)?;
    w.flush().map_err(err)
}

#[tauri::command]
pub fn local_resize(state: State<'_, LocalSessions>, sid: String, cols: u32, rows: u32) -> Result<(), String> {
    let m = state.0.lock().map_err(err)?;
    let p = m.get(&sid).ok_or("yerel oturum yok")?;
    let r = p.master.lock().map_err(err)?
        .resize(PtySize { rows: rows.clamp(1, 500) as u16, cols: cols.clamp(1, 1000) as u16, pixel_width: 0, pixel_height: 0 })
        .map_err(err);
    r
}

#[tauri::command]
pub fn local_close(state: State<'_, LocalSessions>, sid: String) -> Result<(), String> {
    let p = state.0.lock().map_err(err)?.remove(&sid);
    if let Some(p) = p {
        if let Ok(mut k) = p.killer.lock() { let _ = k.kill(); }
    }
    Ok(())
}
