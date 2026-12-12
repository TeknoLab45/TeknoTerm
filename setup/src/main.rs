//! TeknoTerm tek tıkla kurucu.
//!
//! Tauri'nin ürettiği NSIS kurulum dosyasını (yük) gömer; arayüz gösterir, durumu kayıt defterinden tespit eder
//! ve iç NSIS'i sessiz (`/S`) çalıştırır. Kayıt, kısayol, kaldırıcı ve yükseltme mantığı NSIS'te kalır.
//!
//! Komut satırı: (yok) arayüz · `/S` arayüzsüz (çıkış kodu iç NSIS'inki) · `/P` yalnız ilerleme (tıklamasız,
//! bitince uygulamayı açar) · `/D=<yol>` ilk kurulumda klasör.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod sys;

use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{Duration, Instant};
use tauri::{Emitter, Manager};
use tauri_plugin_dialog::DialogExt;

const PAYLOAD: &[u8] = include_bytes!(env!("TEKNOTERM_PAYLOAD_PATH"));
const VERSION: &str = env!("TEKNOTERM_VERSION");
const UNINSTALL_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\TeknoTerm";
const FALLBACK_KEY: &str = r"Software\TeknoLAB\TeknoTerm";
const APP_EXE: &str = "teknoterm.exe";
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

// ---------------------------------------------------------------- günlük

fn log_path() -> PathBuf {
    std::env::temp_dir().join("TeknoTerm-setup.log")
}

fn log(msg: &str) {
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(log_path()) {
        let _ = writeln!(f, "[{}] {msg}", sys::timestamp());
    }
}

// ---------------------------------------------------------------- sürüm ve kayıt defteri

/// "0.5.1" benzeri sürümleri sayısal karşılaştırır (önek/sonek yok sayılır).
fn cmp_version(a: &str, b: &str) -> Ordering {
    fn parts(s: &str) -> Vec<u64> {
        s.trim().trim_start_matches('v').split(['.', '-', '+']).map_while(|p| p.parse::<u64>().ok()).collect()
    }
    let (pa, pb) = (parts(a), parts(b));
    for i in 0..pa.len().max(pb.len()) {
        let o = pa.get(i).unwrap_or(&0).cmp(pb.get(i).unwrap_or(&0));
        if o != Ordering::Equal {
            return o;
        }
    }
    Ordering::Equal
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct Installed {
    version: String,
    dir: String,
}

fn read_installed() -> Option<Installed> {
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let unk = hkcu.open_subkey(UNINSTALL_KEY).ok();
    let version: Option<String> = unk.as_ref().and_then(|k| k.get_value("DisplayVersion").ok());
    // InstallLocation tırnaklı yazılır ("C:\...\TeknoTerm").
    let dir: Option<String> = unk
        .as_ref()
        .and_then(|k| k.get_value::<String, _>("InstallLocation").ok())
        .map(|s| s.trim().trim_matches('"').to_string())
        .or_else(|| hkcu.open_subkey(FALLBACK_KEY).ok().and_then(|k| k.get_value::<String, _>("").ok()))
        .filter(|s| !s.is_empty());
    // Kurulu sayılması için Uninstall anahtarında DisplayVersion şart: kaldırıcı TeknoLAB anahtarını
    // geride bırakabilir; tek başına bu anahtar "kurulu" demek değildir (klasör ipucu olarak kullanılır).
    match (version, dir) {
        (Some(version), Some(dir)) => Some(Installed { version, dir }),
        _ => None,
    }
}

fn webview2_present() -> bool {
    use winreg::{
        enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE},
        RegKey,
    };
    const CLIENT: &str = r"Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
    let check = |root: RegKey, key: &str| -> bool {
        root.open_subkey(key)
            .ok()
            .and_then(|k| k.get_value::<String, _>("pv").ok())
            .map_or(false, |v| !v.is_empty() && v != "0.0.0.0")
    };
    check(RegKey::predef(HKEY_LOCAL_MACHINE), r"SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}")
        || check(RegKey::predef(HKEY_LOCAL_MACHINE), r"SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}")
        || check(RegKey::predef(HKEY_CURRENT_USER), CLIENT)
}

fn default_dir() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(|| PathBuf::from(r"C:\Users\Public"));
    base.join("TeknoTerm")
}

fn exe_in(dir: &Path) -> PathBuf {
    dir.join(APP_EXE)
}

// ---------------------------------------------------------------- iç NSIS

/// Yükü `%TEMP%\TeknoTerm-setup-<kimlik>\inner-setup.exe` olarak yazar.
fn write_payload() -> std::io::Result<PathBuf> {
    let dir = std::env::temp_dir().join(format!("TeknoTerm-setup-{}", sys::unique_suffix()));
    std::fs::create_dir_all(&dir)?;
    let exe = dir.join("inner-setup.exe");
    std::fs::write(&exe, PAYLOAD)?;
    Ok(exe)
}

fn cleanup_payload(exe: &Path) {
    if let Some(d) = exe.parent() {
        let _ = std::fs::remove_dir_all(d);
    }
}

/// İç NSIS'i çalıştırır ve bitmesini bekler. `/D=` en sonda ve tırnaksız verilir (NSIS kuralı).
fn run_inner(exe: &Path, silent: bool, dir: Option<&str>) -> std::io::Result<i32> {
    use std::os::windows::process::CommandExt;
    let mut cmd = Command::new(exe);
    let mut line = String::new();
    if silent {
        line.push_str("/S");
    }
    if let Some(d) = dir {
        if !line.is_empty() {
            line.push(' ');
        }
        line.push_str("/D=");
        line.push_str(d);
    }
    cmd.raw_arg(&line);
    if silent {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    log(&format!("iç NSIS çalıştırılıyor: {}", line));
    let t = Instant::now();
    let code = cmd.status()?.code().unwrap_or(-1);
    log(&format!("iç NSIS bitti: çıkış kodu {code}, {:.1} sn", t.elapsed().as_secs_f32()));
    Ok(code)
}

// ---------------------------------------------------------------- durum

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SetupState {
    version: String,
    /// fresh | update | repair | downgrade
    kind: String,
    installed: Option<Installed>,
    default_dir: String,
    running: bool,
    desktop_shortcut: bool,
    mode: String,
    /// Test için `TEKNOTERM_SETUP_LANG=tr|en` ile arayüz dili zorlanabilir.
    lang: Option<String>,
}

fn desktop_lnk(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path().desktop_dir().ok().map(|d| d.join("TeknoTerm.lnk"))
}

fn is_running(dir: &Path) -> bool {
    !sys::pids_of(&exe_in(dir)).is_empty()
}

#[tauri::command]
fn setup_state(app: tauri::AppHandle, mode: tauri::State<'_, Mode>) -> SetupState {
    let installed = read_installed();
    let kind = match &installed {
        None => "fresh",
        Some(i) => match cmp_version(&i.version, VERSION) {
            Ordering::Less => "update",
            Ordering::Equal => "repair",
            Ordering::Greater => "downgrade",
        },
    };
    let running = installed.as_ref().map_or(false, |i| is_running(Path::new(&i.dir)));
    let desktop_shortcut = desktop_lnk(&app).map_or(false, |p| p.exists());
    SetupState {
        version: VERSION.into(),
        kind: kind.into(),
        installed,
        default_dir: default_dir().to_string_lossy().into(),
        running,
        desktop_shortcut,
        mode: mode.0.clone(),
        lang: std::env::var("TEKNOTERM_SETUP_LANG").ok(),
    }
}

// ---------------------------------------------------------------- komutlar

fn validate_dir(dir: &str) -> Result<PathBuf, String> {
    let p = PathBuf::from(dir.trim().trim_matches('"'));
    if !p.is_absolute() || dir.contains(['<', '>', '|', '"', '*', '?']) {
        return Err("dir_invalid".into());
    }
    let lower = p.to_string_lossy().to_lowercase();
    for bad in ["\\program files", "\\windows\\"] {
        if lower.contains(bad) {
            return Err("dir_admin".into());
        }
    }
    if let Err(e) = std::fs::create_dir_all(&p) {
        log(&format!("klasör oluşturulamadı {}: {e}", p.display()));
        return Err("dir_unwritable".into());
    }
    let probe = p.join(".teknoterm-yazma-denemesi");
    match std::fs::write(&probe, b"x") {
        Ok(_) => {
            let _ = std::fs::remove_file(&probe);
            Ok(p)
        }
        Err(e) => {
            log(&format!("klasöre yazılamıyor {}: {e}", p.display()));
            Err("dir_unwritable".into())
        }
    }
}

#[tauri::command]
fn setup_check_dir(dir: String) -> Result<(), String> {
    validate_dir(&dir).map(|_| ())
}

#[tauri::command]
fn setup_pick_dir(app: tauri::AppHandle) -> Option<String> {
    app.dialog().file().blocking_pick_folder().map(|p| p.to_string())
}

/// Çalışan TeknoTerm'i kapatır: önce pencere kapatma iletisi, 5 sn sonra sonlandırma.
#[tauri::command]
async fn setup_close_running() -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(|| {
        let Some(i) = read_installed() else { return Ok(()) };
        let exe = exe_in(Path::new(&i.dir));
        let pids = sys::pids_of(&exe);
        if pids.is_empty() {
            return Ok(());
        }
        log(&format!("çalışan TeknoTerm kapatılıyor: {pids:?}"));
        for p in &pids {
            sys::post_close(*p);
        }
        let t = Instant::now();
        while t.elapsed() < Duration::from_secs(5) {
            if sys::pids_of(&exe).is_empty() {
                return Ok(());
            }
            std::thread::sleep(Duration::from_millis(200));
        }
        for p in sys::pids_of(&exe) {
            log(&format!("süreç sonlandırılıyor: {p}"));
            sys::terminate(p);
        }
        std::thread::sleep(Duration::from_millis(500));
        if sys::pids_of(&exe).is_empty() {
            Ok(())
        } else {
            Err("close_failed".into())
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct InstallOpts {
    /// Yalnız ilk kurulumda kullanılır; güncelleme/onarımda kayıttaki klasör korunur.
    dir: Option<String>,
    desktop: bool,
}

#[derive(Serialize, Clone)]
struct Step {
    id: &'static str,
}

fn step(app: &tauri::AppHandle, id: &'static str) {
    log(&format!("adım: {id}"));
    let _ = app.emit("setup-step", Step { id });
}

fn install_inner(app: &tauri::AppHandle, opts: InstallOpts) -> Result<(), String> {
    let before = read_installed();
    let dir: PathBuf = match &before {
        Some(i) if Path::new(&i.dir).join("uninstall.exe").exists() || exe_in(Path::new(&i.dir)).exists() => PathBuf::from(&i.dir),
        _ => validate_dir(opts.dir.as_deref().unwrap_or(&default_dir().to_string_lossy()))?,
    };
    let fresh = before.is_none();

    step(app, "prepare");
    let inner = write_payload().map_err(|e| {
        log(&format!("yük yazılamadı: {e}"));
        "payload_write".to_string()
    })?;

    step(app, "files");
    // Test kancası: ilerleme ekranını görmek için iç kurulumdan önce bekler.
    if let Some(ms) = std::env::var("TEKNOTERM_SETUP_DELAY_MS").ok().and_then(|v| v.parse::<u64>().ok()) {
        std::thread::sleep(Duration::from_millis(ms));
    }
    // /D yalnız ilk kurulumda geçirilir; güncelleme/onarımda NSIS kayıttaki klasörü kullanır.
    let dir_arg = if fresh { Some(dir.to_string_lossy().to_string()) } else { None };
    let code = run_inner(&inner, true, dir_arg.as_deref()).map_err(|e| {
        log(&format!("iç NSIS başlatılamadı: {e}"));
        "inner_start".to_string()
    });
    cleanup_payload(&inner);
    let code = code?;
    if code != 0 {
        return Err(format!("inner_exit:{code}"));
    }

    step(app, "shortcuts");
    // Sessiz kurulum masaüstü kısayolunu her zaman oluşturur; kullanıcının seçimine göre ayarla.
    if let Some(lnk) = desktop_lnk(app) {
        if !opts.desktop && lnk.exists() {
            let _ = std::fs::remove_file(&lnk);
            log("masaüstü kısayolu kaldırıldı (seçim)");
        }
    }

    step(app, "verify");
    let after = read_installed().ok_or_else(|| "verify_registry".to_string())?;
    if cmp_version(&after.version, VERSION) != Ordering::Equal {
        log(&format!("sürüm uyuşmuyor: kayıt {} ≠ {VERSION}", after.version));
        return Err("verify_version".into());
    }
    if !exe_in(Path::new(&after.dir)).exists() {
        log(&format!("{} bulunamadı", exe_in(Path::new(&after.dir)).display()));
        return Err("verify_exe".into());
    }
    step(app, "done");
    Ok(())
}

#[tauri::command]
async fn setup_install(app: tauri::AppHandle, opts: InstallOpts) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || install_inner(&app, opts)).await.map_err(|e| e.to_string())?
}

fn launch_app() -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    let i = read_installed().ok_or("not_installed")?;
    Command::new(exe_in(Path::new(&i.dir)))
        .current_dir(&i.dir)
        .creation_flags(0x0000_0008) // DETACHED_PROCESS
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn setup_launch() -> Result<(), String> {
    launch_app()
}

#[tauri::command]
fn setup_log(msg: String) {
    log(&format!("arayüz: {msg}"));
}

#[tauri::command]
fn setup_open_log() {
    let _ = Command::new("notepad.exe").arg(log_path()).spawn();
}

#[tauri::command]
fn setup_exit(app: tauri::AppHandle) {
    // Süreç çıkınca WebView2 veri klasörü kilitten kurtulur; gecikmeli ayrı bir komutla silinir.
    {
        use std::os::windows::process::CommandExt;
        let d = std::env::temp_dir().join("TeknoTerm-setup-ui");
        let _ = Command::new("cmd.exe")
            .raw_arg(format!("/c ping -n 4 127.0.0.1 >nul & rmdir /s /q \"{}\"", d.display()))
            .creation_flags(CREATE_NO_WINDOW)
            .spawn();
    }
    app.exit(0);
}

// ---------------------------------------------------------------- giriş noktası

struct Mode(String);

struct Args {
    silent: bool,
    progress: bool,
    dir: Option<String>,
}

fn parse_args() -> Args {
    let argv: Vec<String> = std::env::args().skip(1).collect();
    let mut a = Args { silent: false, progress: false, dir: None };
    let mut i = 0;
    while i < argv.len() {
        let s = &argv[i];
        if s.eq_ignore_ascii_case("/S") {
            a.silent = true;
        } else if s.eq_ignore_ascii_case("/P") {
            a.progress = true;
        } else if s.len() >= 3 && s[..3].eq_ignore_ascii_case("/D=") {
            // NSIS kuralı: /D= son argümandır, geri kalan her şey yoldur (boşluklu olabilir).
            a.dir = Some(argv[i..].join(" ")[3..].trim_matches('"').to_string());
            break;
        }
        i += 1;
    }
    a
}

/// `/S`: arayüzsüz; iç NSIS'in çıkış kodunu aynen döndürür (kurulu eski sürümlerin güncelleyicisi bunu kullanır).
fn run_silent(args: &Args) -> i32 {
    log(&format!("sessiz mod, kurucu sürümü {VERSION}"));
    let inner = match write_payload() {
        Ok(p) => p,
        Err(e) => {
            log(&format!("yük yazılamadı: {e}"));
            return 1;
        }
    };
    let code = run_inner(&inner, true, args.dir.as_deref()).unwrap_or_else(|e| {
        log(&format!("iç NSIS başlatılamadı: {e}"));
        1
    });
    cleanup_payload(&inner);
    code
}

/// WebView2 yoksa arayüz açılamaz: iç NSIS'i görünür (klasik sihirbaz) çalıştırır; o da WebView2'yi indirir.
fn run_fallback_gui() -> i32 {
    log("WebView2 bulunamadı: klasik kurulum sihirbazı açılıyor");
    let Ok(inner) = write_payload() else { return 1 };
    let code = run_inner(&inner, false, None).unwrap_or(1);
    cleanup_payload(&inner);
    code
}

fn main() {
    let _ = std::fs::write(log_path(), "");
    let args = parse_args();
    if args.silent {
        std::process::exit(run_silent(&args));
    }
    if !webview2_present() {
        std::process::exit(run_fallback_gui());
    }
    let mode = if args.progress { "progress" } else { "ui" };
    log(&format!("arayüz modu: {mode}, sürüm {VERSION}"));

    let result = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(Mode(mode.into()))
        .invoke_handler(tauri::generate_handler![
            setup_state,
            setup_check_dir,
            setup_pick_dir,
            setup_close_running,
            setup_install,
            setup_launch,
            setup_open_log,
            setup_log,
            setup_exit
        ])
        .setup(|app| {
            let data = std::env::temp_dir().join("TeknoTerm-setup-ui");
            tauri::WebviewWindowBuilder::new(app, "main", tauri::WebviewUrl::App("index.html".into()))
                .title("TeknoTerm Kurulum")
                .inner_size(460.0, 470.0)
                .resizable(false)
                .maximizable(false)
                .decorations(false)
                .shadow(true)
                .center()
                .background_color(tauri::window::Color(13, 15, 18, 255))
                .data_directory(data)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!());
    let _ = std::fs::remove_dir_all(std::env::temp_dir().join("TeknoTerm-setup-ui"));
    if let Err(e) = result {
        log(&format!("arayüz başlatılamadı: {e}"));
        std::process::exit(run_fallback_gui());
    }
}
