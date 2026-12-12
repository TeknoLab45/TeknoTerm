use std::path::PathBuf;

fn main() {
    println!("cargo:rerun-if-env-changed=TEKNOTERM_PAYLOAD");
    println!("cargo:rerun-if-changed=windows-manifest.xml");
    println!("cargo:rerun-if-changed=../src-tauri/tauri.conf.json");

    // Yük: Tauri'nin ürettiği iç NSIS kurulum dosyası (scripts/build-setup.ps1 verir).
    let payload = std::env::var("TEKNOTERM_PAYLOAD").unwrap_or_else(|_| {
        panic!("TEKNOTERM_PAYLOAD ortam değişkeni yok: iç NSIS kurulum dosyasının yolunu verin (scripts/build-setup.ps1 yapar)")
    });
    let payload = PathBuf::from(payload);
    let payload = payload
        .canonicalize()
        .unwrap_or_else(|e| panic!("TEKNOTERM_PAYLOAD okunamadı ({}): {e}", payload.display()));
    println!("cargo:rerun-if-changed={}", payload.display());
    // Windows'ta canonicalize "\?\" öneki ekler; include_bytes! için çıkarılır.
    let p = payload.to_string_lossy().trim_start_matches(r"\?\").to_string();
    println!("cargo:rustc-env=TEKNOTERM_PAYLOAD_PATH={p}");

    // Sürümün tek kaynağı: ana uygulamanın tauri.conf.json dosyası.
    let conf = std::fs::read_to_string("../src-tauri/tauri.conf.json").expect("../src-tauri/tauri.conf.json okunamadı");
    let v: serde_json::Value = serde_json::from_str(&conf).expect("tauri.conf.json çözümlenemedi");
    let ver = v["version"].as_str().expect("tauri.conf.json içinde version yok");
    println!("cargo:rustc-env=TEKNOTERM_VERSION={ver}");

    let manifest = std::fs::read_to_string("windows-manifest.xml").expect("windows-manifest.xml okunamadı");
    let attrs = tauri_build::Attributes::new()
        .windows_attributes(tauri_build::WindowsAttributes::new().app_manifest(manifest));
    tauri_build::try_build(attrs).expect("tauri-build başarısız");
}
