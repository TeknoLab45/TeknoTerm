# Kurulum (setup) planı

Issue: TEK-778 · Hazırlayan: Lead · Tarih: 2026-12-12 · Taban: `main` `ea05132` (v0.3.0 sonrası) · Uygulayan: BatuPC

## Amaç
Kullanıcı tek bir `TeknoTerm-Setup.exe` indirsin, birkaç tıkla (yönetici izni istemeden) kursun. Kurulum pencereleri
uygulamanın tasarımına (obsidian koyu zemin + amber vurgu, `>_` logosu) uysun. Sonunda `main`'e merge ve tag.

## Şu an ne kullanıyoruz
- Tauri'nin hazır paketleyicisi: `src-tauri/tauri.conf.json` → `bundle.targets: ["nsis", "msi"]`. Release workflow'u
  (`.github/workflows/release.yml`, `tauri-action`) tag'de **iki** kurulum dosyası yayınlıyor: NSIS `.exe` ve WiX `.msi`.
- NSIS hiç özelleştirilmemiş: varsayılan NSIS görünümü (gri, Windows 2000 tarzı), dil İngilizce, varsayılan kurulum
  modu tüm kullanıcılar (UAC/yönetici izni isteyebilir), yayıncı/açıklama bilgisi yok.
- WebView2: `downloadBootstrapper` (Windows 10/11'de zaten var; yoksa kurulum indirir). Bu kalır.

## Karar ve neden
- **Yalnız NSIS, MSI kalkar.** MSI kurumsal dağıtım (GPO/Intune) içindir; bizde gerek yok. İki dosya kullanıcıyı
  şaşırtıyor ve release derlemesini uzatıyor (WiX adımı). `targets: ["nsis"]`.
- **Özel NSIS şablonu yazmıyoruz.** Tauri'nin NSIS şablonu yapılandırmayla markalanabiliyor (ikon, başlık ve yan
  görsel, dil, kurulum modu). Şablonu kopyalayıp değiştirmek her Tauri sürümünde bakım yükü olur; "basit ve sade"
  isteğine yapılandırma yeterli.
- **Kullanıcı başına kurulum (`currentUser`).** `%LOCALAPPDATA%\Programs\TeknoTerm`'e kurar, **yönetici izni istemez**,
  güncelleme/yeniden kurma da izinsiz olur. Uygulama verisi (`%APPDATA%\dev.teknolab.teknoterm`) zaten kullanıcıya ait.
- **Dil Türkçe**, dil seçici gösterilmez.
- Ayrıca tamamen özel bir kurulum arayüzü (Tauri/WebView ile ayrı bir "setup uygulaması") **önermiyorum**: ayrı
  bir program, imzalama ve güncelleme sorunu getirir; kazancı yalnız görsel.

## Hedef kurulum akışı
1. **Hoş geldiniz** — sol yan görsel (koyu obsidian zemin, amber `>_` logo, "TeknoTerm", sürüm, "SSH · SFTP · Snippet").
2. **Kurulum klasörü** — varsayılan `%LOCALAPPDATA%\Programs\TeknoTerm` (değiştirilebilir).
3. (Tauri şablonu gösterirse) Başlat menüsü klasörü — `TeknoTerm`.
4. **Kuruluyor** — ilerleme çubuğu, üstte başlık görseli (küçük logo + koyu şerit).
5. **Tamamlandı** — "TeknoTerm'i çalıştır" işaretli; masaüstü kısayolu seçeneği (şablon sunuyorsa).

Kaldırma: Ayarlar > Uygulamalar'da "TeknoTerm", yayıncı "TeknoLAB". Kaldırıcıdaki "uygulama verilerini sil"
seçeneği (Tauri şablonunda var) varsayılan **kapalı** kalır; sunucu listesi ve known_hosts kaybolmasın. Windows
Kimlik Bilgileri'ndeki parolalar kaldırmada silinmez (beklenen davranış; dokümana yazılır).

## İş listesi (BatuPC, dal `agent/tek-778-kurulum`, `main`'den)

1. **K1 Görseller** — `src-tauri/installer/` klasörü:
   - `sidebar.svg` → `sidebar.bmp` **164×314**, 24-bit BMP (NSIS hoş geldiniz/bitti sayfası sol görseli).
     Zemin obsidian #0D0F12 → #13161B dikey geçiş, hafif nokta deseni (uygulamadaki `.noise-bg` gibi), ortada amber
     gradyan (#F59E0B → #E86F3A) yuvarlak kare içinde `>_`, altında "TeknoTerm" (Plus Jakarta Sans, açık gri), altta
     küçük "TeknoLAB" ve sürüm yok (sürüm görsele gömülmez; her sürümde yeniden üretmek gerekmesin).
   - `header.svg` → `header.bmp` **150×57**, 24-bit BMP (iç sayfaların sağ üst görseli): koyu zemin + küçük logo.
   - Yüksek DPI için aynı oranlarda 2× sürümleri de üret; Tauri tek dosya kabul ediyorsa 1× kullan, ölçeklemede bulanık
     görünürse raporla.
   - Üretim betiği `src-tauri/installer/build-images.mjs` (ya da `.ps1`): SVG → BMP. Araç seçimi BatuPC'de; tercihen
     yeni npm bağımlılığı eklemeden (ör. Edge headless ile PNG + PowerShell `System.Drawing` ile 24-bit BMP). Hem SVG
     hem BMP repoya girer; betik nasıl çalıştırılacağı dosya başında yazar.
   - NSIS BMP'yi beyaz kenarla gösterebilir: kenarda 1 px beyaz çizgi olmamalı; ekran görüntüsünde kontrol et.
2. **K2 Yapılandırma** — `tauri.conf.json`:
   ```json
   "bundle": {
     "targets": ["nsis"],
     "publisher": "TeknoLAB",
     "copyright": "© 2026 TeknoLAB",
     "category": "DeveloperTool",
     "shortDescription": "SSH ve SFTP istemcisi",
     "longDescription": "TeknoTerm: sekmeli SSH terminali, SFTP dosya yöneticisi, snippet'ler ve canlı sunucu panosu.",
     "homepage": "https://github.com/TeknoLab45/TeknoTerm",
     "windows": {
       "webviewInstallMode": { "type": "downloadBootstrapper" },
       "nsis": {
         "installMode": "currentUser",
         "languages": ["Turkish"],
         "displayLanguageSelector": false,
         "installerIcon": "icons/icon.ico",
         "headerImage": "installer/header.bmp",
         "sidebarImage": "installer/sidebar.bmp",
         "startMenuFolder": "TeknoTerm",
         "compression": "lzma"
       }
     }
   }
   ```
   Alan adları Tauri 2 şemasına göre doğrulanır (`$schema` uyarı vermemeli); şemada farklıysa şemaya uy.
   Türkçe NSIS dil dosyası Tauri'de yoksa `customLanguageFiles` ile eklenir ya da metinler İngilizce kalır (raporla).
3. **K3 Release workflow** — `release.yml` `releaseBody` metni: "Windows kurulum dosyası (`TeknoTerm_<sürüm>_x64-setup.exe`).
   Yönetici izni gerekmez. Beta sürümdür." MSI satırı kalkar. `tauri-action` ayarı başka değişmez.
4. **K4 Yerelde gerçek deneme (laptop)** — `npx tauri build` ile setup'ı üret ve laptopta:
   - Kur (UAC penceresi **çıkmamalı**), her sayfanın ekran görüntüsünü al.
   - Uygulama açılıyor; Başlat menüsünde ve (seçildiyse) masaüstünde kısayol var, ikon doğru.
   - Var olan `store.json` / sunucu listesi korunuyor (üstüne kurulum).
   - Eski sürüm (v0.3.0, perMachine kurulduysa) ile çakışma: iki ayrı kayıt oluşuyor mu bak; oluşuyorsa raporda yaz
     ve kullanıcıya eskisini kaldırmasını söyle (otomatik silme yapma).
   - Kaldır: uygulama klasörü ve kısayollar gidiyor, `%APPDATA%\dev.teknolab.teknoterm` kalıyor.
   - Kurulum dosyası boyutunu yaz.
5. **K5 Sürüm** — `0.3.1`: `package.json`, `package-lock.json`, `src-tauri/Cargo.toml` (+ `Cargo.lock`),
   `tauri.conf.json`.
6. **K6 Doküman** — `README.md` kurulum bölümü (indir → çalıştır → yönetici izni yok, kaldırma, verilerin yeri),
   `docs/MIMARI.md` "Paketleme" bölümü (NSIS, currentUser, görsellerin üretimi), `docs/DEGISIKLIKLER.md`,
   `docs/README.md` indeksine bu plan.
7. **K7 Merge ve tag** — `npm run build` ve `cargo check` geçince, K4 sonuçları iyiyse `main`'e `--no-ff` merge,
   `v0.3.1` annotated tag, push; `git ls-remote` ile doğrula. Release workflow'unun sonucunu bekleme zorunlu değil,
   linki rapora yaz.

## Doğrulama (rapora)
- K4 ekran görüntüleri: hoş geldiniz, klasör, kuruluyor, bitti, Ayarlar > Uygulamalar satırı.
- UAC çıkmadı mı, kısayollar, veri korunumu, kaldırma sonucu, setup boyutu.
- `main` ve `v0.3.1^{}` SHA'ları.

## Riskler
- `currentUser`'a geçiş: v0.3.0'ı tüm kullanıcılar için kurmuş biri iki kopya görebilir (K4'te kontrol).
- NSIS görselleri yalnız BMP kabul eder ve DPI ölçeklemesinde bulanıklaşabilir; kabul edilebilir.
- Kod imzalama yok: Windows SmartScreen "Bilinmeyen yayıncı" uyarısı verir ("Ek bilgi" > "Yine de çalıştır").
  İmzalama sertifikası para gerektirir; kapsam dışı, dokümana yazılır.

## İzin
Kullanıcının sözü: "işi batupc ye ver halletsin ve merge + tag çıkartsın".
