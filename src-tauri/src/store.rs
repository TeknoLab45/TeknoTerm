use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

const KEYRING_SERVICE: &str = "teknoterm";

#[derive(Serialize, Deserialize, Default)]
pub struct Store {
    #[serde(default)]
    pub hosts: Vec<serde_json::Value>,
    #[serde(default)]
    pub snippets: Vec<serde_json::Value>,
}

pub fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let d = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    Ok(d)
}

#[tauri::command]
pub fn store_load(app: AppHandle) -> Result<Store, String> {
    let p = data_dir(&app)?.join("store.json");
    match std::fs::read_to_string(&p) {
        Ok(s) => serde_json::from_str(&s).map_err(|e| format!("store.json okunamadı: {e}")),
        Err(_) => Ok(Store::default()),
    }
}

#[tauri::command]
pub fn store_save(app: AppHandle, store: Store) -> Result<(), String> {
    let p = data_dir(&app)?.join("store.json");
    let tmp = p.with_extension("json.tmp");
    let s = serde_json::to_string_pretty(&store).map_err(|e| e.to_string())?;
    std::fs::write(&tmp, s).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, &p).map_err(|e| e.to_string())
}

fn entry(id: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, id).map_err(|e| e.to_string())
}

pub fn secret_get(id: &str) -> Option<String> {
    entry(id).ok()?.get_password().ok()
}

#[tauri::command]
pub fn secret_set(id: String, secret: String) -> Result<(), String> {
    entry(&id)?.set_password(&secret).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn secret_has(id: String) -> bool {
    secret_get(&id).is_some()
}

#[tauri::command]
pub fn secret_delete(id: String) -> Result<(), String> {
    match entry(&id)?.delete_credential() {
        Ok(_) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}
