//! Yedekleme (dışa/içe aktarma): `.teknoterm.json`.
//! Gizli bilgiler (keyring parolaları, anahtar dosyaları) yalnız burada işlenir: Argon2id ile türetilen anahtarla
//! AES-256-GCM ile şifrelenir. Düz metin gizli bilgi arayüze (JS) hiçbir zaman dönmez.
use crate::store::{data_dir, secret_get, secret_set};
use aes_gcm::aead::{Aead, AeadCore, KeyInit, OsRng, Payload};
use aes_gcm::Aes256Gcm;
use argon2::{Algorithm, Argon2, Params, Version};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use tauri::AppHandle;
use zeroize::Zeroize;

const FORMAT: &str = "teknoterm-backup";
const VERSION: u64 = 1;
const MAX_FILE: u64 = 20 * 1024 * 1024;
const MAX_KEY_FILE: u64 = 1024 * 1024;
const MIN_PASS: usize = 8;
/// Argon2id varsayılanı: 64 MiB, 3 tur, 1 hat.
const KDF_M: u32 = 64 * 1024;
const KDF_T: u32 = 3;
const KDF_P: u32 = 1;
const AAD: &[u8] = b"teknoterm-backup:v1";

#[derive(Serialize, Deserialize, Default)]
struct KeyFile {
    name: String,
    /// base64
    content: String,
}

#[derive(Serialize, Deserialize, Default)]
struct SecretEntry {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    secret: Option<String>,
    #[serde(default, rename = "keyFile", skip_serializing_if = "Option::is_none")]
    key_file: Option<KeyFile>,
}

/// Dosyadaki `secrets` alanı (şifreli).
#[derive(Serialize, Deserialize)]
struct Sealed {
    kdf: String,
    m: u32,
    t: u32,
    p: u32,
    salt: String,
    nonce: String,
    cipher: String,
    data: String,
    /// Şifreli girdi sayısı (önizleme için; gizli değil)
    count: usize,
    #[serde(rename = "keyFiles")]
    key_files: usize,
}

fn derive(pass: &str, salt: &[u8], m: u32, t: u32, p: u32) -> Result<[u8; 32], String> {
    let params = Params::new(m, t, p, Some(32)).map_err(|e| e.to_string())?;
    let mut key = [0u8; 32];
    Argon2::new(Algorithm::Argon2id, Version::V0x13, params)
        .hash_password_into(pass.as_bytes(), salt, &mut key)
        .map_err(|e| e.to_string())?;
    Ok(key)
}

fn seal_with(entries: &HashMap<String, SecretEntry>, pass: &str, m: u32, t: u32, p: u32) -> Result<Sealed, String> {
    let mut plain = serde_json::to_vec(entries).map_err(|e| e.to_string())?;
    let mut salt = [0u8; 16];
    getrandom_fill(&mut salt)?;
    let mut key = derive(pass, &salt, m, t, p)?;
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| e.to_string())?;
    let nonce = Aes256Gcm::generate_nonce(&mut OsRng);
    let data = cipher.encrypt(&nonce, Payload { msg: &plain, aad: AAD }).map_err(|_| "Şifreleme başarısız".to_string());
    key.zeroize();
    plain.zeroize();
    Ok(Sealed {
        kdf: "argon2id".into(), m, t, p,
        salt: B64.encode(salt), nonce: B64.encode(nonce), cipher: "aes-256-gcm".into(),
        data: B64.encode(data?),
        count: entries.values().filter(|e| e.secret.is_some()).count(),
        key_files: entries.values().filter(|e| e.key_file.is_some()).count(),
    })
}

fn getrandom_fill(buf: &mut [u8]) -> Result<(), String> {
    use aes_gcm::aead::rand_core::RngCore;
    OsRng.try_fill_bytes(buf).map_err(|e| e.to_string())
}

/// Yanlış parola ve bozuk dosya aynı hatayı verir (GCM doğrulaması).
fn open_sealed(s: &Sealed, pass: &str) -> Result<HashMap<String, SecretEntry>, String> {
    const BAD: &str = "Parola yanlış ya da dosya bozuk";
    if s.kdf != "argon2id" || s.cipher != "aes-256-gcm" {
        return Err("Desteklenmeyen şifreleme biçimi".into());
    }
    // Kötü niyetli dosyadan aşırı bellek/süre istenmesini önle
    if s.m > 256 * 1024 || s.t > 10 || s.p > 4 || s.m < 8 || s.t < 1 || s.p < 1 {
        return Err("Geçersiz şifreleme parametreleri".into());
    }
    let salt = B64.decode(&s.salt).map_err(|_| BAD.to_string())?;
    let nonce = B64.decode(&s.nonce).map_err(|_| BAD.to_string())?;
    let data = B64.decode(&s.data).map_err(|_| BAD.to_string())?;
    if nonce.len() != 12 || salt.len() < 8 {
        return Err(BAD.into());
    }
    let mut key = derive(pass, &salt, s.m, s.t, s.p)?;
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| e.to_string())?;
    key.zeroize();
    let mut plain = cipher
        .decrypt(aes_gcm::Nonce::from_slice(&nonce), Payload { msg: &data, aad: AAD })
        .map_err(|_| BAD.to_string())?;
    let r = serde_json::from_slice(&plain).map_err(|_| BAD.to_string());
    plain.zeroize();
    r
}

fn check_path(path: &str) -> Result<PathBuf, String> {
    let p = PathBuf::from(path);
    if !p.extension().map(|e| e.eq_ignore_ascii_case("json")).unwrap_or(false) {
        return Err("Yedek dosyası .json uzantılı olmalı".into());
    }
    Ok(p)
}

/// Anahtar dosya adından yalnız güvenli karakterleri bırakır (yol geçişi yok).
fn safe_name(n: &str) -> String {
    let base = n.rsplit(['/', '\\']).next().unwrap_or("key");
    let s: String = base.chars().map(|c| if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_') { c } else { '_' }).collect();
    let s = s.trim_start_matches('.').to_string();
    if s.is_empty() { "key".into() } else { s.chars().take(80).collect() }
}

/// Dışa aktarır. `payload` arayüzün hazırladığı bölümlerdir (ayarlar, sunucular, snippetler…); `secretIds` listesindeki
/// sunucuların keyring kayıtları ve (istenirse) `keyPath` dosyaları şifrelenip `secrets` alanına konur.
#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub fn backup_export(
    app: AppHandle,
    path: String,
    mut payload: Value,
    secret_ids: Vec<String>,
    include_key_files: bool,
    include_known_hosts: bool,
    passphrase: Option<String>,
) -> Result<serde_json::Value, String> {
    let p = check_path(&path)?;
    let obj = payload.as_object_mut().ok_or("Geçersiz yedek verisi")?;
    obj.remove("secrets");
    obj.insert("format".into(), json!(FORMAT));
    obj.insert("version".into(), json!(VERSION));
    if include_known_hosts {
        let kh = data_dir(&app)?.join("known_hosts.json");
        let v: Value = std::fs::read_to_string(kh).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_else(|| json!({}));
        obj.insert("knownHosts".into(), v);
    }

    // Anahtar dosyası yolları, arayüzün gönderdiği sunucu kayıtlarından (id → keyPath) bulunur.
    let key_paths: HashMap<String, String> = obj
        .get("hosts")
        .and_then(|h| h.as_array())
        .map(|a| {
            a.iter()
                .filter_map(|h| Some((h.get("id")?.as_str()?.to_string(), h.get("keyPath")?.as_str()?.to_string())))
                .filter(|(_, k)| !k.is_empty())
                .collect()
        })
        .unwrap_or_default();

    let mut entries: HashMap<String, SecretEntry> = HashMap::new();
    let mut missing_keys = 0usize;
    for id in &secret_ids {
        let mut e = SecretEntry::default();
        e.secret = secret_get(id);
        if include_key_files {
            if let Some(kp) = key_paths.get(id) {
                let kp = Path::new(kp);
                match std::fs::metadata(kp) {
                    Ok(m) if m.is_file() && m.len() <= MAX_KEY_FILE => {
                        let bytes = std::fs::read(kp).map_err(|e| format!("Anahtar dosyası okunamadı: {e}"))?;
                        let name = kp.file_name().and_then(|s| s.to_str()).unwrap_or("key").to_string();
                        e.key_file = Some(KeyFile { name, content: B64.encode(bytes) });
                    }
                    _ => missing_keys += 1,
                }
            }
        }
        if e.secret.is_some() || e.key_file.is_some() {
            entries.insert(id.clone(), e);
        }
    }

    let mut sealed_count = 0;
    if !entries.is_empty() {
        let pass = passphrase.unwrap_or_default();
        if pass.chars().count() < MIN_PASS {
            return Err(format!("Dışa aktarma parolası en az {MIN_PASS} karakter olmalı"));
        }
        let s = seal_with(&entries, &pass, KDF_M, KDF_T, KDF_P)?;
        sealed_count = s.count + s.key_files;
        obj.insert("secrets".into(), serde_json::to_value(&s).map_err(|e| e.to_string())?);
    }

    let out = serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())?;
    let tmp = p.with_extension("json.tmp");
    std::fs::write(&tmp, out).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, &p).map_err(|e| e.to_string())?;
    Ok(json!({ "sealed": sealed_count, "missingKeyFiles": missing_keys }))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupInfo {
    /// `secrets` hariç dosya içeriği
    pub payload: Value,
    pub has_secrets: bool,
    pub secret_count: usize,
    pub key_file_count: usize,
}

fn read_backup(path: &str) -> Result<Value, String> {
    let p = check_path(path)?;
    let meta = std::fs::metadata(&p).map_err(|e| format!("Dosya okunamadı: {e}"))?;
    if meta.len() > MAX_FILE {
        return Err("Yedek dosyası çok büyük (en çok 20 MB)".into());
    }
    let s = std::fs::read_to_string(&p).map_err(|e| format!("Dosya okunamadı: {e}"))?;
    let v: Value = serde_json::from_str(&s).map_err(|_| "Bu bir TeknoTerm yedeği değil (geçersiz JSON)".to_string())?;
    if v.get("format").and_then(|f| f.as_str()) != Some(FORMAT) {
        return Err("Bu bir TeknoTerm yedeği değil".into());
    }
    let ver = v.get("version").and_then(|n| n.as_u64()).ok_or("Yedek sürümü okunamadı")?;
    if ver > VERSION {
        return Err("Bu yedek daha yeni bir TeknoTerm sürümüne ait".into());
    }
    Ok(v)
}

/// Yedeği okur, biçim/sürüm denetler. Şifreli gizli bilgiyi döndürmez; yalnız var olduğunu ve sayısını bildirir.
#[tauri::command]
pub fn backup_read(path: String) -> Result<BackupInfo, String> {
    let mut v = read_backup(&path)?;
    let sealed = v.as_object_mut().and_then(|o| o.remove("secrets"));
    let (has, count, kf) = match sealed.and_then(|s| serde_json::from_value::<Sealed>(s).ok()) {
        Some(s) => (true, s.count, s.key_files),
        None => (false, 0, 0),
    };
    Ok(BackupInfo { payload: v, has_secrets: has, secret_count: count, key_file_count: kf })
}

fn sealed_of(path: &str) -> Result<Sealed, String> {
    let v = read_backup(path)?;
    let s = v.get("secrets").ok_or("Yedekte şifreli gizli bilgi yok")?;
    serde_json::from_value(s.clone()).map_err(|_| "Şifreli bölüm okunamadı".to_string())
}

/// Parolayı hiçbir şey yazmadan doğrular (içe aktarma başlamadan önce).
#[tauri::command]
pub fn backup_check_passphrase(path: String, passphrase: String) -> Result<(), String> {
    open_sealed(&sealed_of(&path)?, &passphrase).map(|_| ())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportedSecrets {
    pub restored: usize,
    /// yeni sunucu id → yazılan anahtar dosyası yolu
    pub key_paths: HashMap<String, String>,
}

/// Gizli bilgileri çözüp keyring'e yazar, anahtar dosyalarını `app_data_dir/keys/` altına koyar.
/// `id_map`: yedekteki sunucu id'si → bu makinedeki id. Eşleşmeyen girdiler atlanır. Yanlış parolada hiçbir şey yazılmaz.
#[tauri::command]
pub fn backup_import_secrets(
    app: AppHandle,
    path: String,
    passphrase: String,
    id_map: HashMap<String, String>,
) -> Result<ImportedSecrets, String> {
    let entries = open_sealed(&sealed_of(&path)?, &passphrase)?;
    let keys_dir = data_dir(&app)?.join("keys");
    let mut restored = 0;
    let mut key_paths = HashMap::new();
    for (old, e) in entries {
        let Some(new) = id_map.get(&old) else { continue };
        if new.is_empty() || !new.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
            continue;
        }
        if let Some(kf) = &e.key_file {
            let bytes = B64.decode(&kf.content).map_err(|_| "Anahtar dosyası bozuk".to_string())?;
            if bytes.len() as u64 > MAX_KEY_FILE {
                continue;
            }
            std::fs::create_dir_all(&keys_dir).map_err(|e| e.to_string())?;
            let target = keys_dir.join(format!("{new}_{}", safe_name(&kf.name)));
            std::fs::write(&target, bytes).map_err(|e| format!("Anahtar dosyası yazılamadı: {e}"))?;
            key_paths.insert(new.clone(), target.to_string_lossy().to_string());
        }
        if let Some(s) = &e.secret {
            secret_set(new.clone(), s.clone())?;
            restored += 1;
        }
    }
    Ok(ImportedSecrets { restored, key_paths })
}

#[cfg(test)]
mod tests {
    use super::*;

    const TEST_PASS: &str = "Test-Parolasi-12345";
    const SECRET: &str = "cok-gizli-sunucu-parolasi-XYZ";

    fn sample() -> HashMap<String, SecretEntry> {
        let mut m = HashMap::new();
        m.insert("h1".into(), SecretEntry { secret: Some(SECRET.into()), key_file: None });
        m.insert("h2".into(), SecretEntry { secret: None, key_file: Some(KeyFile { name: "id_ed25519".into(), content: B64.encode(b"-----KEY-----") }) });
        m
    }

    #[test]
    fn roundtrip() {
        // Test hızlı olsun diye hafif parametreler; üretimde KDF_M/T/P kullanılır.
        let s = seal_with(&sample(), TEST_PASS, 8, 1, 1).unwrap();
        assert_eq!((s.count, s.key_files), (1, 1));
        let back = open_sealed(&s, TEST_PASS).unwrap();
        assert_eq!(back["h1"].secret.as_deref(), Some(SECRET));
        assert_eq!(B64.decode(&back["h2"].key_file.as_ref().unwrap().content).unwrap(), b"-----KEY-----");
    }

    #[test]
    fn production_params_roundtrip() {
        let s = seal_with(&sample(), TEST_PASS, KDF_M, KDF_T, KDF_P).unwrap();
        assert_eq!(open_sealed(&s, TEST_PASS).unwrap().len(), 2);
    }

    #[test]
    fn wrong_passphrase_fails() {
        let s = seal_with(&sample(), TEST_PASS, 8, 1, 1).unwrap();
        let e = open_sealed(&s, "baska-parola-1234").err().unwrap();
        assert_eq!(e, "Parola yanlış ya da dosya bozuk");
    }

    #[test]
    fn tampered_data_fails() {
        let mut s = seal_with(&sample(), TEST_PASS, 8, 1, 1).unwrap();
        let mut d = B64.decode(&s.data).unwrap();
        d[0] ^= 1;
        s.data = B64.encode(d);
        assert!(open_sealed(&s, TEST_PASS).is_err());
    }

    #[test]
    fn plaintext_not_in_output() {
        let s = seal_with(&sample(), TEST_PASS, 8, 1, 1).unwrap();
        let text = serde_json::to_string(&s).unwrap();
        assert!(!text.contains(SECRET) && !text.contains(TEST_PASS) && !text.contains("KEY-----"));
        assert!(!text.contains(&B64.encode(SECRET)));
    }

    /// Gerçek bir yedek dosyası yazar (hedef: target/test-backup/); dışarıdan `findstr` ile denetlenebilir.
    #[test]
    fn writes_sample_file_without_plaintext() {
        let s = seal_with(&sample(), TEST_PASS, KDF_M, KDF_T, KDF_P).unwrap();
        let doc = json!({ "format": FORMAT, "version": VERSION, "hosts": [{"id":"h1","name":"x","host":"1.2.3.4","port":22,"user":"root","auth":"password"}], "secrets": s });
        let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("target").join("test-backup");
        std::fs::create_dir_all(&dir).unwrap();
        let f = dir.join("ornek.teknoterm.json");
        std::fs::write(&f, serde_json::to_string_pretty(&doc).unwrap()).unwrap();
        let text = std::fs::read_to_string(&f).unwrap();
        assert!(!text.contains(SECRET) && !text.contains(TEST_PASS));
        // Dosya, backup_read'in kabul ettiği biçimde ve çözülebilir
        let v = read_backup(f.to_str().unwrap()).unwrap();
        let sealed: Sealed = serde_json::from_value(v["secrets"].clone()).unwrap();
        assert_eq!(open_sealed(&sealed, TEST_PASS).unwrap()["h1"].secret.as_deref(), Some(SECRET));
    }

    #[test]
    fn read_rejects_newer_version_and_foreign_json() {
        let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("target").join("test-backup");
        std::fs::create_dir_all(&dir).unwrap();
        let f = dir.join("yeni.json");
        std::fs::write(&f, r#"{"format":"teknoterm-backup","version":2}"#).unwrap();
        assert_eq!(read_backup(f.to_str().unwrap()).unwrap_err(), "Bu yedek daha yeni bir TeknoTerm sürümüne ait");
        std::fs::write(&f, r#"{"foo":1}"#).unwrap();
        assert!(read_backup(f.to_str().unwrap()).is_err());
        assert!(check_path("a.txt").is_err());
    }

    #[test]
    fn unique_salt_and_nonce() {
        let a = seal_with(&sample(), TEST_PASS, 8, 1, 1).unwrap();
        let b = seal_with(&sample(), TEST_PASS, 8, 1, 1).unwrap();
        assert_ne!(a.salt, b.salt);
        assert_ne!(a.nonce, b.nonce);
        assert_ne!(a.data, b.data);
    }

    #[test]
    fn abusive_params_rejected() {
        let mut s = seal_with(&sample(), TEST_PASS, 8, 1, 1).unwrap();
        s.m = 4 * 1024 * 1024;
        assert!(open_sealed(&s, TEST_PASS).is_err());
    }

    #[test]
    fn safe_names() {
        assert_eq!(safe_name("..\\..\\evil key"), "evil_key");
        assert_eq!(safe_name("../x"), "x");
        assert_eq!(safe_name(""), "key");
    }
}
