use russh_sftp::client::SftpSession;
use serde::Serialize;
use std::sync::Arc;
use tauri::State;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

use crate::ssh::{get, Sessions};

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// Bağlantı başına tek SFTP oturumu; yoksa açıp saklar.
async fn open(state: &State<'_, Sessions>, sid: &str) -> Result<Arc<SftpSession>, String> {
    let s = get(state, sid)?;
    let mut slot = s.sftp.lock().await;
    if let Some(x) = slot.as_ref() {
        return Ok(x.clone());
    }
    let ch = {
        let h = s.handle.lock().await;
        h.channel_open_session().await.map_err(err)?
    };
    ch.request_subsystem(true, "sftp").await.map_err(err)?;
    let sftp = Arc::new(SftpSession::new(ch.into_stream()).await.map_err(err)?);
    *slot = Some(sftp.clone());
    Ok(sftp)
}

async fn invalidate(state: &State<'_, Sessions>, sid: &str) {
    if let Ok(s) = get(state, sid) {
        *s.sftp.lock().await = None;
    }
}

fn looks_closed(e: &str) -> bool {
    let l = e.to_lowercase();
    l.contains("closed") || l.contains("channel") || l.contains("eof") || l.contains("broken pipe")
}

/// Önbellekteki oturumla çalıştırır; kanal kapanmışsa önbelleği boşaltıp bir kez yeniden dener.
macro_rules! with_sftp {
    ($state:expr, $sid:expr, |$s:ident| $body:expr) => {{
        let mut attempt = 0;
        loop {
            let $s = open(&$state, &$sid).await?;
            let r: Result<_, String> = async { $body }.await;
            match r {
                Ok(v) => break Ok(v),
                Err(e) if attempt == 0 && looks_closed(&e) => {
                    invalidate(&$state, &$sid).await;
                    attempt += 1;
                }
                Err(e) => break Err(e),
            }
        }
    }};
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    name: String,
    is_dir: bool,
    size: u64,
    perm: String,
    mode: u32,
    mtime: u32,
}

#[derive(Serialize)]
pub struct Listing {
    path: String,
    entries: Vec<Entry>,
}

fn perm_string(mode: u32) -> String {
    let kind = match mode & 0o170000 {
        0o040000 => 'd',
        0o120000 => 'l',
        _ => '-',
    };
    let mut s = String::from(kind);
    for shift in [6, 3, 0] {
        let b = (mode >> shift) & 7;
        s.push(if b & 4 != 0 { 'r' } else { '-' });
        s.push(if b & 2 != 0 { 'w' } else { '-' });
        s.push(if b & 1 != 0 { 'x' } else { '-' });
    }
    s
}

/// Mutlak ve "." / ".." içermeyen yolda canonicalize turunu atlar.
fn is_plain_abs(p: &str) -> bool {
    p.starts_with('/') && !p.split('/').any(|s| s == "." || s == "..")
}

#[tauri::command]
pub async fn sftp_list(state: State<'_, Sessions>, sid: String, path: String) -> Result<Listing, String> {
    with_sftp!(state, sid, |sftp| {
        let real = if is_plain_abs(&path) {
            path.trim_end_matches('/').to_string()
        } else {
            sftp.canonicalize(&path).await.map_err(err)?
        };
        let real = if real.is_empty() { "/".to_string() } else { real };
        let mut entries = Vec::new();
        for e in sftp.read_dir(&real).await.map_err(err)? {
            let name = e.file_name();
            if name == "." || name == ".." {
                continue;
            }
            let m = e.metadata();
            let mode = m.permissions.unwrap_or(0);
            entries.push(Entry {
                name,
                is_dir: mode & 0o170000 == 0o040000,
                size: m.size.unwrap_or(0),
                perm: perm_string(mode),
                mode: mode & 0o7777,
                mtime: m.mtime.unwrap_or(0),
            });
        }
        Ok(Listing { path: real, entries })
    })
}

#[tauri::command]
pub async fn sftp_read_text(state: State<'_, Sessions>, sid: String, path: String) -> Result<String, String> {
    with_sftp!(state, sid, |sftp| {
        let mut f = sftp.open(&path).await.map_err(err)?;
        let mut buf = Vec::new();
        f.read_to_end(&mut buf).await.map_err(err)?;
        String::from_utf8(buf).map_err(|_| "Dosya UTF-8 metin değil".to_string())
    })
}

#[tauri::command]
pub async fn sftp_write_text(state: State<'_, Sessions>, sid: String, path: String, content: String) -> Result<(), String> {
    with_sftp!(state, sid, |sftp| {
        // .bak yedeği (dosya yoksa sessizce geç)
        if let Ok(old) = sftp.read(&path).await {
            if let Ok(mut b) = sftp.create(format!("{path}.bak")).await {
                let _ = b.write_all(&old).await;
                let _ = b.shutdown().await;
            }
        }
        let mut f = sftp.create(&path).await.map_err(err)?;
        f.write_all(content.as_bytes()).await.map_err(err)?;
        f.shutdown().await.map_err(err)?;
        Ok(())
    })
}

#[tauri::command]
pub async fn sftp_download(state: State<'_, Sessions>, sid: String, remote: String, local: String) -> Result<(), String> {
    with_sftp!(state, sid, |sftp| {
        let mut src = sftp.open(&remote).await.map_err(err)?;
        let mut dst = tokio::fs::File::create(&local).await.map_err(err)?;
        tokio::io::copy(&mut src, &mut dst).await.map_err(err)?;
        dst.flush().await.map_err(err)?;
        Ok(())
    })
}

#[tauri::command]
pub async fn sftp_upload(state: State<'_, Sessions>, sid: String, local: String, remote: String) -> Result<(), String> {
    with_sftp!(state, sid, |sftp| {
        let mut src = tokio::fs::File::open(&local).await.map_err(err)?;
        let mut dst = sftp.create(&remote).await.map_err(err)?;
        tokio::io::copy(&mut src, &mut dst).await.map_err(err)?;
        dst.shutdown().await.map_err(err)?;
        Ok(())
    })
}

#[tauri::command]
pub async fn sftp_remove(state: State<'_, Sessions>, sid: String, path: String, is_dir: bool) -> Result<(), String> {
    with_sftp!(state, sid, |sftp| {
        if is_dir {
            sftp.remove_dir(&path).await.map_err(err)?;
        } else {
            sftp.remove_file(&path).await.map_err(err)?;
        }
        Ok(())
    })
}

#[tauri::command]
pub async fn sftp_mkdir(state: State<'_, Sessions>, sid: String, path: String) -> Result<(), String> {
    with_sftp!(state, sid, |sftp| {
        sftp.create_dir(&path).await.map_err(err)?;
        Ok(())
    })
}

#[tauri::command]
pub async fn sftp_rename(state: State<'_, Sessions>, sid: String, from: String, to: String) -> Result<(), String> {
    with_sftp!(state, sid, |sftp| {
        sftp.rename(&from, &to).await.map_err(err)?;
        Ok(())
    })
}

#[tauri::command]
pub async fn sftp_chmod(state: State<'_, Sessions>, sid: String, path: String, mode: u32) -> Result<(), String> {
    with_sftp!(state, sid, |sftp| {
        let mut m = sftp.metadata(&path).await.map_err(err)?;
        let kind = m.permissions.unwrap_or(0) & 0o170000;
        m.size = None;
        m.uid = None;
        m.user = None;
        m.gid = None;
        m.group = None;
        m.atime = None;
        m.mtime = None;
        m.permissions = Some(kind | (mode & 0o7777));
        sftp.set_metadata(&path, m).await.map_err(err)?;
        Ok(())
    })
}
