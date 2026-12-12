//! GitHub Releases üzerinden güncelleme: son sürümü sorgular, kurulum dosyasını indirir ve kurar.
//! Ek crate gerektirmez: HTTP için Windows'un yerleşik `curl.exe` aracı kullanılır.
//! Not: depo private ise anonim sorgu 404 döner; `TEKNOTERM_GITHUB_TOKEN` ortam değişkeni verilirse kullanılır.

use serde::Serialize;
use std::process::Command;

const REPO: &str = "TeknoLab45/TeknoTerm";
const DL_PREFIX: &str = "https://github.com/TeknoLab45/TeknoTerm/releases/download/";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub version: String,
    pub tag: String,
    pub notes: String,
    pub page: String,
    pub asset_url: Option<String>,
    pub asset_name: Option<String>,
}

fn curl() -> Command {
    let mut c = Command::new("curl.exe");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    c.args(["-sSL", "--fail-with-body", "--max-time", "120", "-A", "TeknoTerm-updater"]);
    c
}

fn token() -> Option<String> {
    std::env::var("TEKNOTERM_GITHUB_TOKEN").ok().filter(|t| !t.trim().is_empty())
}

/// GitHub'daki en yeni (taslak olmayan) sürümü döndürür. Sürüm karşılaştırması arayüzde yapılır.
#[tauri::command]
pub async fn update_check() -> Result<UpdateInfo, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let mut c = curl();
        c.args(["-H", "Accept: application/vnd.github+json"]);
        if let Some(t) = token() {
            c.args(["-H", &format!("Authorization: Bearer {t}")]);
        }
        c.arg(format!("https://api.github.com/repos/{REPO}/releases?per_page=10"));
        let out = c.output().map_err(|e| format!("curl çalışmadı: {e}"))?;
        let body = String::from_utf8_lossy(&out.stdout).to_string();
        if !out.status.success() {
            if body.contains("Not Found") {
                return Err("sürümler okunamadı (404): depo private olabilir".into());
            }
            return Err(format!("GitHub'a ulaşılamadı: {}", String::from_utf8_lossy(&out.stderr).trim()));
        }
        let v: serde_json::Value = serde_json::from_str(&body).map_err(|e| format!("yanıt okunamadı: {e}"))?;
        let rel = v
            .as_array()
            .and_then(|a| a.iter().find(|r| !r["draft"].as_bool().unwrap_or(false)))
            .ok_or("henüz yayımlanmış sürüm yok")?;
        let tag = rel["tag_name"].as_str().unwrap_or("").to_string();
        let asset = rel["assets"]
            .as_array()
            .and_then(|a| a.iter().find(|x| x["name"].as_str().map_or(false, |n| n.ends_with("-setup.exe"))));
        Ok(UpdateInfo {
            version: tag.trim_start_matches('v').to_string(),
            tag,
            notes: rel["body"].as_str().unwrap_or("").to_string(),
            page: rel["html_url"].as_str().unwrap_or("").to_string(),
            asset_url: asset.and_then(|x| x["browser_download_url"].as_str()).map(String::from),
            asset_name: asset.and_then(|x| x["name"].as_str()).map(String::from),
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Kurucuyu (setup.exe) indirir ve `/P` (yalnız ilerleme penceresi) ile çalıştırır; kurucu yeni sürümü kendisi açar.
/// Başarıda bu uygulama kapanır.
#[tauri::command]
pub async fn update_install(app: tauri::AppHandle, url: String) -> Result<(), String> {
    if !url.starts_with(DL_PREFIX) || !url.ends_with("-setup.exe") || url.contains(['\'', '"', '`', ' ']) {
        return Err("geçersiz güncelleme adresi".into());
    }
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let dest = std::env::temp_dir().join("TeknoTerm-update-setup.exe");
    let (d2, u2) = (dest.clone(), url.clone());
    tauri::async_runtime::spawn_blocking(move || {
        let _ = std::fs::remove_file(&d2);
        let mut c = curl();
        c.args(["--max-time", "600", "-o"]).arg(&d2).arg(&u2);
        let out = c.output().map_err(|e| format!("curl çalışmadı: {e}"))?;
        let size = std::fs::metadata(&d2).map(|m| m.len()).unwrap_or(0);
        if !out.status.success() || size < 100_000 {
            let _ = std::fs::remove_file(&d2);
            return Err("indirme başarısız".to_string());
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())??;

    let (d, e) = (dest.to_string_lossy().to_string(), exe.to_string_lossy().to_string());
    if d.contains('\'') || e.contains('\'') {
        return Err("yol güvenli değil".into());
    }
    // Uygulama kapandıktan sonra kurucu `/P` ile çalışır (ilerleme gösterir, bitince yeni sürümü kendisi açar).
    // Kurucu hata verirse eski uygulama yeniden açılır.
    let script = "& { param($i,$e) Start-Sleep -Seconds 2; $p = Start-Process -FilePath $i -ArgumentList '/P' -Wait -PassThru; if ($p.ExitCode -ne 0) { Start-Process -FilePath $e } }";
    let mut p = Command::new("powershell.exe");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP. DETACHED_PROCESS ile birleşince powershell.exe -Command
        // betiği çalıştırmadan çıkış kodu 0 ile biter (TEK-800'de ölçüldü); bu bayraklarla uygulama kapansa da yaşar.
        p.creation_flags(0x0800_0000 | 0x0000_0200);
    }
    p.args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", &format!("{script} '{d}' '{e}'")]);
    p.spawn().map_err(|e| format!("kurulum başlatılamadı: {e}"))?;
    app.exit(0);
    Ok(())
}
