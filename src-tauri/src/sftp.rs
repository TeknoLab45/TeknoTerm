use russh_sftp::client::SftpSession;
use serde::Serialize;
use tauri::State;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

use crate::ssh::{get, Sessions};

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

async fn open(state: &State<'_, Sessions>, sid: &str) -> Result<SftpSession, String> {
    let s = get(state, sid)?;
    let ch = {
        let h = s.handle.lock().await;
        h.channel_open_session().await.map_err(err)?
    };
    ch.request_subsystem(true, "sftp").await.map_err(err)?;
    SftpSession::new(ch.into_stream()).await.map_err(err)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    name: String,
    is_dir: bool,
    size: u64,
    perm: String,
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

#[tauri::command]
pub async fn sftp_list(state: State<'_, Sessions>, sid: String, path: String) -> Result<Listing, String> {
    let sftp = open(&state, &sid).await?;
    let real = sftp.canonicalize(&path).await.map_err(err)?;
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
            mtime: m.mtime.unwrap_or(0),
        });
    }
    let _ = sftp.close().await;
    Ok(Listing { path: real, entries })
}

#[tauri::command]
pub async fn sftp_read_text(state: State<'_, Sessions>, sid: String, path: String) -> Result<String, String> {
    let sftp = open(&state, &sid).await?;
    let mut f = sftp.open(&path).await.map_err(err)?;
    let mut buf = Vec::new();
    f.read_to_end(&mut buf).await.map_err(err)?;
    let _ = sftp.close().await;
    String::from_utf8(buf).map_err(|_| "Dosya UTF-8 metin değil".to_string())
}

#[tauri::command]
pub async fn sftp_write_text(state: State<'_, Sessions>, sid: String, path: String, content: String) -> Result<(), String> {
    let sftp = open(&state, &sid).await?;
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
    let _ = sftp.close().await;
    Ok(())
}

#[tauri::command]
pub async fn sftp_download(state: State<'_, Sessions>, sid: String, remote: String, local: String) -> Result<(), String> {
    let sftp = open(&state, &sid).await?;
    let mut src = sftp.open(&remote).await.map_err(err)?;
    let mut dst = tokio::fs::File::create(&local).await.map_err(err)?;
    tokio::io::copy(&mut src, &mut dst).await.map_err(err)?;
    dst.flush().await.map_err(err)?;
    let _ = sftp.close().await;
    Ok(())
}

#[tauri::command]
pub async fn sftp_upload(state: State<'_, Sessions>, sid: String, local: String, remote: String) -> Result<(), String> {
    let sftp = open(&state, &sid).await?;
    let mut src = tokio::fs::File::open(&local).await.map_err(err)?;
    let mut dst = sftp.create(&remote).await.map_err(err)?;
    tokio::io::copy(&mut src, &mut dst).await.map_err(err)?;
    dst.shutdown().await.map_err(err)?;
    let _ = sftp.close().await;
    Ok(())
}

#[tauri::command]
pub async fn sftp_remove(state: State<'_, Sessions>, sid: String, path: String, is_dir: bool) -> Result<(), String> {
    let sftp = open(&state, &sid).await?;
    if is_dir {
        sftp.remove_dir(&path).await.map_err(err)?;
    } else {
        sftp.remove_file(&path).await.map_err(err)?;
    }
    let _ = sftp.close().await;
    Ok(())
}

#[tauri::command]
pub async fn sftp_mkdir(state: State<'_, Sessions>, sid: String, path: String) -> Result<(), String> {
    let sftp = open(&state, &sid).await?;
    sftp.create_dir(&path).await.map_err(err)?;
    let _ = sftp.close().await;
    Ok(())
}

#[tauri::command]
pub async fn sftp_rename(state: State<'_, Sessions>, sid: String, from: String, to: String) -> Result<(), String> {
    let sftp = open(&state, &sid).await?;
    sftp.rename(&from, &to).await.map_err(err)?;
    let _ = sftp.close().await;
    Ok(())
}
