mod sftp;
mod ssh;
mod store;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .manage(ssh::Sessions::default())
        .manage(ssh::Runs::default())
        .manage(ssh::Monitors::default())
        .setup(|app| {
            // Ana pencere etiketi capabilities ile eşleşmeli.
            let _ = app.get_webview_window("main");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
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
            ssh::ssh_run,
            ssh::ssh_run_cancel,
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
        .run(tauri::generate_context!())
        .expect("TeknoTerm başlatılamadı");
}
