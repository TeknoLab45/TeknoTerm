# Geliştirme, build, test ve sürüm

## Gereksinimler
Node 20+ (laptopta Node 26 LTS), Rust stable (msvc), Windows 10/11 + WebView2, VS Build Tools, **NASM** (`aws-lc-sys` ister; yokken Windows derlemesi düşer; winget ile kurulur, laptopta `%LOCALAPPDATA%\bin\NASM`).

## Geliştirme ortamı
```
npm install
npm run tauri dev      # Vite (arayüz) + Rust derlemesi
npm run build          # tsc --noEmit + vite build
cargo check            # src-tauri içinde
npm run tauri build    # yalnız iç NSIS paketi
powershell -File scripts/build-setup.ps1   # kullanıcıya giden kurucu: dist-setup\TeknoTerm_<sürüm>_x64-setup.exe
```
- **Hot reload:** React/TS değişikliği Vite HMR ile anında görünür. Rust değişikliğinde `tauri dev` otomatik yeniden derleyip uygulamayı yeniden başlatır (debug, genelde 10-40 sn; ilk derleme birkaç dk). Yeniden başlayınca açık SSH oturumları kapanır. `tauri.conf.json` ve tailwind ayarı değişince `tauri dev` elle yeniden başlatılır.
- **Kullanıcının laptopu:** proje `C:\dev\TeknoTerm`; tek tıkla `dev.bat` (PATH'e node/cargo/NASM ekler, gerekirse `npm ci`, sonra `npx tauri dev`). `dev.bat` repoda değildir (`.git/info/exclude`). Kullanıcı `main`'i çalıştırır; ajan dalındaki işler `main`'e girmeden görünmez (konuşmada bu yüzden karışıklık yaşandı).
- **Vite izleme:** `vite.config.ts` `src-tauri/**` klasörünü izlemez (yoksa Windows'ta `EBUSY` ile Vite çöker).
- **Tarayıcı önizlemesi:** `.multica/environments.toml` Vite'ı ağda açar (8 saat); yalnız arayüz, gerçek SSH/Tauri işlevi yok.
- `src-tauri/Cargo.lock` repoda takipte değil (sürümler her derlemede değişebilir). İstenirse ayrı iş. `setup/Cargo.lock` takiptedir (kurucu bağımlılıkları sabit kalsın).

## Test
- Otomatik test yok. Doğrulama: `npm run build`, `cargo check` (CI'da da), elle deneme `tauri dev` ile.
- CI (`.github/workflows/ci.yml`): windows-latest, her push ve PR'de `npm run build` + `cargo check` (ana uygulama) + `cargo check` (`setup/`, sahte yükle), yaklaşık 3-7 dk. `workflow_dispatch` ile elle çalıştırılınca ek "setup-artifact" işi gerçek kurucuyu üretip `teknoterm-setup` artifact'ı olarak yükler (`gh run download <id>`); derleme araçları olmayan makinede denemek için. İstenirse yalnız `main` ve PR'larda çalışacak şekilde kısıtlanabilir (önerildi, yapılmadı).

## Sürüm ve release
1. Sürüm 4 yerde birlikte artar: `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`. `docs/DEGISIKLIKLER.md` güncellenir.
2. `main`'e merge edilir (kullanıcı izniyle), `vX.Y.Z` tag'i atılır.
3. `.github/workflows/release.yml` tag ile tetiklenir: windows-latest'te `scripts/build-setup.ps1` kurucuyu üretir ve `gh release create` ile GitHub Release'e (pre-release) tek dosya ekler: `TeknoTerm_<sürüm>_x64-setup.exe` (~5,9 MB; setup + gömülü NSIS). Asset adı `-setup.exe` ile biter (uygulama içi güncelleyici bunu arar). Süre ~10-12 dk.
4. Kod imzası yok; SmartScreen "Bilinmeyen yayıncı" uyarısı verir.

### Release derleme süresi
Release profili `lto = true`, `codegen-units = 1` (küçük dosya, yavaş derleme). Laptopta sıfırdan ~5 dk, artımlı ~3 dk. Seçenekler: laptopta elle release (`gh release create`), `lto = "thin"` + `codegen-units = 16`, self-hosted runner (public repoda güvenlik riski, önerilmiyor). **Karar verilmedi.**

## Kurulum paketi
Ayrıntı: `MIMARI.md` "Paketleme", planlar `PLAN_KURULUM.md` (v0.3) ve `PLAN_TEK_TIK_KURULUM.md` (v0.6.0), VM test sonuçları `TEST_TEK_TIK_KURULUM.md`. Özet: tek `setup.exe` (arayüzlü, ilk kurulum/güncelleme/onarım), içinde Tauri NSIS (`currentUser`, yönetici izni yok, `%LOCALAPPDATA%\TeknoTerm`).
- **Yerelde derleme (Windows):** Node 20+, Rust stable, VS Build Tools (MSVC), NASM **ya da** `AWS_LC_SYS_PREBUILT_NASM=1` (aws-lc-sys hazır nesne dosyalarını kullanır, NASM gerekmez). Sonra `powershell -ExecutionPolicy Bypass -File scripts/build-setup.ps1` (`-SkipInner`: iç NSIS aynı sürüm için hazırsa atlar).
- **Elle deneme:** `setup.exe` (arayüz), `setup.exe /S` (sessiz, çıkış kodu), `setup.exe /P` (yalnız ilerleme). Test kancaları için MIMARI.md.
- Kaldırmada "uygulama verilerini sil" kapalı; Kimlik Bilgileri'ndeki parolalar kalır.


## Dallar
`agent/tek-778-*` dallarının tamamı `main`'e birleşmiş durumdadır (v0.3.1 sonrası bekleyen merge yok). Plan dalları: `agent/tek-778-plan-v0.2`, `-light-plan`, `-hostform-plan`, `-setup-plan`.
