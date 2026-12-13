mod backup;
mod local;
mod sftp;
mod ssh;
mod store;
mod update;

use tauri::Manager;

/// Yalnız http/https bağlantıları varsayılan tarayıcıda açar (kabuk yorumlamasına girmeden).
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("yalnız http/https bağlantıları açılır".into());
    }
    #[cfg(windows)]
    let r = std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", &url]).spawn();
    #[cfg(target_os = "macos")]
    let r = std::process::Command::new("open").arg(&url).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let r = std::process::Command::new("xdg-open").arg(&url).spawn();
    r.map(|_| ()).map_err(|e| e.to_string())
}

/// Uygulama veri klasörünü dosya yöneticisinde açar.
#[tauri::command]
fn open_data_dir(app: tauri::AppHandle) -> Result<(), String> {
    let d = store::data_dir(&app)?;
    #[cfg(windows)]
    let r = std::process::Command::new("explorer").arg(&d).spawn();
    #[cfg(target_os = "macos")]
    let r = std::process::Command::new("open").arg(&d).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let r = std::process::Command::new("xdg-open").arg(&d).spawn();
    r.map(|_| ()).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .manage(ssh::Sessions::default())
        .manage(ssh::Runs::default())
        .manage(ssh::Monitors::default())
        .manage(local::LocalSessions::default())
        .setup(|app| {
            // Ana pencere etiketi capabilities ile eşleşmeli.
            let _ = app.get_webview_window("main");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            open_url,
            store::store_load,
            store::store_save,
            store::secret_set,
            store::secret_has,
            store::secret_delete,
            ssh::ssh_connect,
            ssh::ssh_write,
            ssh::ssh_resize,
            ssh::ssh_disconnect,
            ssh::ssh_exec,
            local::local_open,
            local::local_start,
            local::local_write,
            local::local_resize,
            local::local_close,
            ssh::ssh_run,
            ssh::ssh_run_cancel,
            ssh::ssh_test,
            ssh::known_hosts_list,
            ssh::known_hosts_delete,
            open_data_dir,
            update::update_check,
            update::update_install,
            ssh::known_hosts_import,
            backup::backup_export,
            backup::backup_read,
            backup::backup_check_passphrase,
            backup::backup_import_secrets,
            ssh::monitor_start,
            ssh::monitor_stop,
            sftp::sftp_list,
            sftp::sftp_read_text,
            sftp::sftp_write_text,
            sftp::sftp_download,
            sftp::sftp_upload,
            sftp::sftp_remove,
            sftp::sftp_mkdir,
            sftp::sftp_rename,
            sftp::sftp_chmod,
        ])
        .build(tauri::generate_context!())
        .expect("TeknoTerm başlatılamadı")
        .run(|app, event| {
            // Uygulama kapanırken yerel kabuk süreçleri arkada kalmasın.
            if let tauri::RunEvent::Exit = event {
                if let Some(s) = app.try_state::<local::LocalSessions>() { s.kill_all(); }
            }
        });
}
