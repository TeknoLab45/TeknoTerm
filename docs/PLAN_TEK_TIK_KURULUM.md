# Tek tıkla kurulum planı (v0.6.0)

Issue: TEK-793 · Hazırlayan: Lead · Tarih: 2026-12-12 · Taban: `main` `44d12c5` (v0.5.1) · Uygulayan: WinVMAgent
Tasarım kaynağı: `design/kurulum-ui-gemini.html` (Gemini, yalnız arayüz; kullanıcının eki).

## Amaç ve kapsam
- Kullanıcı tek `TeknoTerm_<sürüm>_x64-setup.exe` indirir; uygulamanın görünümünde (koyu, amber `>_`), adım adım
  sihirbaz olmadan **tek tıkla** kurar.
- Aynı dosya **ilk kurulum, güncelleme ve yeniden kurma (onarım)** durumlarını tanır ve sorunsuz çalışır; uygulama
  içi güncelleme (Ayarlar > Güncelleme) de bozulmaz.
- Sürüm **0.6.0** (MINOR, kullanıcının açık isteği). `main`'e merge ve `v0.6.0` tag'ini WinVMAgent yapar.
- Kapsam dışı: kaldırıcının görünümü (NSIS kaldırıcısı olduğu gibi kalır), kod imzalama, macOS/Linux.

## Bugün ne var
- Tauri'nin NSIS paketleyicisi (`tauri.conf.json` `bundle.targets: ["nsis"]`, `installMode: currentUser`, Türkçe,
  özel BMP görseller). Klasik NSIS sihirbazı: Hoş geldiniz → Klasör → Kuruluyor → Bitti.
- Release: tag → `release.yml` (`tauri-action`) → tek asset `TeknoTerm_<v>_x64-setup.exe` (~2,6 MB).
- Uygulama içi güncelleme (`src-tauri/src/update.rs`, v0.5.1): son release'te adı `-setup.exe` ile biten asset'i
  indirir, uygulamayı kapatır, PowerShell ile `setup.exe /S` çalıştırır (`-Wait`), sonra eski exe yolunu açar.
  **Bu, kurulu v0.5.1'lerin v0.6.0'a geçiş yolu; yeni setup `/S` ile sessiz çalışmak zorunda.**

## Yöntem kararı
| Seçenek | Tasarıma uyum | Güncelleme/onarım | Bakım | Karar |
|---|---|---|---|---|
| Tauri NSIS, yapılandırma (bugünkü) | Düşük (klasik sihirbaz) | Var | Yok | Yetmez |
| Tauri NSIS özel şablon (`nsis.template`, nsDialogs) | Orta-düşük: yuvarlak köşe, gölge, animasyon yok; her Tauri sürümünde şablon bakımı | Var | Yüksek | Hayır |
| Inno Setup (+ kendi kaldırıcısı, kayıt anahtarları) | Orta-düşük (VCL sihirbazı, Pascal betik) | Sıfırdan yazılır; Tauri NSIS kayıtlarıyla çakışır (iki kayıt riski) | Yüksek | Hayır |
| Kendi kurucumuz (dosya kopyala + kayıt + kaldırıcı yaz) | Tam | Sıfırdan, hata riski yüksek | Yüksek | Hayır |
| **Tauri NSIS + önünde WebView2 arayüzlü küçük "setup" exe** | **Tam (aynı HTML/CSS)** | **NSIS'in mevcut yükseltme/onarım/kaldırma mantığı aynen** | Düşük | **Seçildi** |

Seçilen yapı: Tauri'nin ürettiği NSIS kurulum dosyası **değişmeden** küçük bir Rust + Tauri 2 programının içine gömülür
(`include_bytes!`). Bu program (bundan sonra "setup") arayüzü gösterir, karar verir ve iç NSIS'i sessiz çalıştırır.
- **Neden performanslı:** iç NSIS sessiz modda 1-3 sn'de kurar; setup WebView2'yi kullanır (Windows 10/11'de var,
  uygulama da zaten ona bağlı), ek çalışma zamanı yok. Beklenen dosya boyutu ~5-6 MB (2,6 MB yük + ~2,5 MB setup).
- **Neden güvenli:** kurulum, kayıt defteri (`HKCU\...\Uninstall`), kısayol, kaldırıcı, "uygulama açık mı" denetimi
  Tauri NSIS'te kalır; yükseltme ve onarım mantığını yeniden yazmıyoruz. Eski sürümlerle aynı kayıt kullanılır, çift
  kayıt oluşmaz.
- **Geriye uyum:** setup `/S` alırsa arayüzsüz çalışır, iç NSIS'i `/S` ile çalıştırır, bitene kadar bekler ve onun çıkış
  kodunu döndürür. Böylece v0.5.1'in güncelleyicisi değişmeden v0.6.0'a geçer.
- WebView2 yoksa (çok nadir): setup iç NSIS'i **arayüzlü** (klasik sihirbaz) çalıştırır; o da WebView2'yi indirir.

## Setup davranışı
### Başlangıçta durum tespiti
Kayıt defterinden (Tauri NSIS'in yazdığı `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\TeknoTerm`
`DisplayVersion`, `InstallLocation`; yoksa `HKCU\Software\<Manufacturer>\TeknoTerm` varsayılan değeri; anahtar adları
K0'da gerçek kurulumdan doğrulanır) kurulu sürüm ve klasör okunur:

| Durum | Ana düğme | Klasör | Not |
|---|---|---|---|
| Kurulu değil | **Hemen Kur** | Değiştirilebilir (varsayılan `%LOCALAPPDATA%\TeknoTerm`) | |
| Eski sürüm kurulu | **Güncelle** (`0.5.1 → 0.6.0`) | Kilitli, mevcut klasör | Veriler korunur yazısı |
| Aynı sürüm kurulu | **Yeniden kur (onar)** | Kilitli | |
| Daha yeni sürüm kurulu | **Bu sürümü yine de kur** (ikincil, uyarılı) | Kilitli | "Daha yeni sürüm (x) kurulu" uyarısı |
| TeknoTerm açık | "TeknoTerm açık, kapatılacak" uyarısı + **Kapat ve devam et** | | Yalnız kurulum klasöründeki `TeknoTerm.exe` süreçleri; önce `WM_CLOSE`, 5 sn sonra sonlandır |

### Komut satırı
- (yok): arayüz.
- `/S`: arayüz yok, iç NSIS `/S`, çıkış kodu aynen (v0.5.1 güncelleyicisi bunu kullanır).
- `/P`: yalnız ilerleme penceresi (tıklama yok), bitince uygulamayı açar ve kapanır. v0.6.0'ın güncelleyicisi bunu
  kullanır.
- `/D=<yol>` ilk kurulumda iç NSIS'e geçirilir (NSIS kuralı: son argüman, tırnaksız). Güncelleme/onarımda verilmez.

### Kurulum adımları (gerçek olaylar)
1. Yükü `%TEMP%\TeknoTerm-setup-<rastgele>\inner-setup.exe` olarak yaz.
2. İç NSIS'i `/S` (+ seçeneklere göre bayraklar, + gerekiyorsa `/D=`) ile çalıştır, bitmesini bekle.
3. Sonucu doğrula: çıkış kodu 0, `<klasör>\TeknoTerm.exe` var, kayıttaki `DisplayVersion` = yeni sürüm.
4. Masaüstü kısayolu seçimini uygula (aşağıdaki not), geçici klasörü sil.
5. "Başlat" seçiliyse uygulamayı aç ve setup'ı ~1 sn sonra kapat; değilse "Tamamlandı" ekranında kal.
Günlük: `%TEMP%\TeknoTerm-setup.log` (adım, süre, çıkış kodu; gizli bilgi yok).

Kısayol notu: Tauri NSIS sessiz modda masaüstü kısayolunu nasıl ele alıyor (`/NS` hem Başlat menüsünü hem
masaüstünü mü kapatıyor, güncellemede silinmiş kısayolu geri getiriyor mu) K0'da denenir. Şablon masaüstünü ayrı
kontrol etmiyorsa setup, iç kurulumdan sonra `%USERPROFILE%\Desktop\TeknoTerm.lnk`'yi kendisi siler/oluşturur.
Güncelleme/onarımda varsayılan: kullanıcının mevcut kısayol durumu korunur (seçenek, kısayol var mı'ya göre gelir).

### Yetki
- Setup **`asInvoker` manifestiyle** derlenir. Windows, adında "setup" geçen manifestsiz exe'lere otomatik UAC sorar;
  manifest yoksa UAC çıkar. Bu, kabul ölçütüdür (UAC çıkmamalı).
- Klasör seçiminde yazılabilirlik denetimi; `Program Files` gibi yönetici isteyen yer seçilirse uyarı ve engel.

## Tasarım (Gemini taslağına göre değişiklikler)
Taslağın düzeni korunur (üst çubuk, tek kart seçenekler, büyük turuncu düğme, ilerleme, tamamlandı). Düzeltmeler:
1. **Renkler ve yazı tipleri uygulamayla aynı:** turuncu `#f97316` yerine uygulamanın amber vurgusu (`#F59E0B` →
   `#E86F3A`), zemin obsidian (`#0D0F12`/`#13161B`). Tailwind CDN ve Google Fonts **kullanılmaz** (kurulum çevrimdışı
   çalışmalı): elle yazılmış küçük CSS, yazı tipleri `@fontsource` woff2 dosyalarından yerel kopya (yalnız
   kullanılan ağırlıklar) ya da `Segoe UI Variable` yedeği.
2. **Gerçek bilgiler:** sürüm rozeti derlemeden gelir (taslakta sabit `v0.1.0`), "14.2 MB" kaldırılır ya da gerçek
   kurulu boyut yazılır; "2.4 saniyede" ölçülen süreyle değişir ya da kaldırılır.
3. **Uydurma günlükler kaldırılır** (`russh-sftp-bridge.dll`, "ed25519 key agent" gibi var olmayan şeyler). İlerleme
   adımları gerçek: Hazırlanıyor → Dosyalar kuruluyor → Kısayollar → Doğrulanıyor → Tamamlandı. İç NSIS ilerleme
   bildirmediği için çubuk adım tabanlıdır (kurulum sürerken %90'a yavaşça yaklaşır, bitince %100); terminal şeridi
   adım adını gösterir.
4. **Duruma göre başlık/düğme:** "Kuruluma Hazır / Hemen Kur", "Güncelleme hazır 0.5.1 → 0.6.0 / Güncelle",
   "Yeniden kur", sürüm düşürme uyarısı, "TeknoTerm açık" uyarısı (yukarıdaki tablo).
5. **Hata ekranı (yeni):** kısa mesaj, "Tekrar dene", "Günlüğü aç", "Kapat".
6. **Tamamlandı:** otomatik başlatma seçiliyse uygulama açılır ve setup kendiliğinden kapanır; değilse "TeknoTerm'i
   aç" + "Kapat". "Kurulumu Tekrar İzle" ve alttaki "UI Önizleme" çubuğu kaldırılır.
7. **Klasör:** satır içi metin kutusu + "Gözat" (klasör seçici); `%LOCALAPPDATA%` kısaltmasıyla gösterim.
   Güncelleme/onarımda kilitli ve "mevcut klasör" yazar.
8. Kurulum sürerken kapatma düğmesi devre dışı; kurulumdan önce kapatma onaysız kapanır.
9. Pencere: çerçevesiz ~460×400, sürüklenebilir üst çubuk, gölge, Windows 11'de yuvarlak köşe; yeniden
   boyutlandırılamaz; ekranın ortasında; görev çubuğu ikonu uygulama ikonu.
10. Dil: sistem arayüz dili `tr` ise Türkçe, değilse İngilizce (metinler tek küçük sözlükte).
11. Klavye: Enter ana düğme, Esc kapat (kurulum sürerken değil); odak halkası görünür.

## Kod yapısı
- `setup/` (yeni, ayrı Cargo projesi; ana uygulamanın workspace'ine katılmaz):
  - `setup/Cargo.toml` (`tauri` 2, `windows`/`winreg` gibi küçük crate'ler gerekirse; release profili ana uygulamayla
    aynı: `opt-level="s"`, `lto`, `strip`, `panic="abort"`).
  - `setup/tauri.conf.json`: `bundle.active: false` (yalnız exe), tek pencere, `frontendDist: "ui"`.
  - `setup/build.rs`: `tauri_build` + `asInvoker` manifest; `TEKNOTERM_PAYLOAD` ortam değişkeni yoksa derleme net hata
    verir. Sürüm, ana `tauri.conf.json`'dan okunup derlemeye gömülür (tek kaynak).
  - `setup/src/main.rs`: argüman ayrıştırma (`/S`, `/P`, `/D=`), durum tespiti, kurulum adımları, komutlar
    (`setup_state`, `setup_install`, `setup_close_running`, `setup_launch`, `setup_pick_dir`, `setup_open_log`),
    ilerleme olayları (`emit`).
  - `setup/ui/index.html`, `style.css`, `app.js`, `fonts/`: taslaktan uyarlanmış arayüz, derleme adımı yok.
- `scripts/build-setup.ps1`: `npm run tauri build` → iç NSIS yolu → `TEKNOTERM_PAYLOAD` ile `cargo build --release
  --manifest-path setup/Cargo.toml` → `dist-setup/TeknoTerm_<v>_x64-setup.exe`. Yerelde ve CI'da aynı betik.
- `src-tauri/src/update.rs`: `/S` yerine `/P`; uygulamayı yeniden açma işini setup yapar (PowerShell betiği yalnız
  bekleyip setup'ı çalıştırır). İndirme adresi doğrulaması aynen kalır.
- `.github/workflows/release.yml`: `tauri-action` yerine `scripts/build-setup.ps1` + `gh release create
  <tag> dist-setup/TeknoTerm_<v>_x64-setup.exe --prerelease --title ... --notes ...`. **Release'te tek asset** olur ve
  adı `-setup.exe` ile biter (v0.5.1 güncelleyicisi bulur). İç NSIS ayrıca yayınlanmaz.
- `.github/workflows/ci.yml`: mevcut kontrollere `cargo check --manifest-path setup/Cargo.toml` (sahte küçük yükle).
  Ek olarak `workflow_dispatch` ile çalışan "Setup artifact" işi: betiği çalıştırıp exe'yi artifact olarak yükler
  (VM'de derleme araçları yoksa test için).

## Riskler ve açık sorular
- **WinVMAgent'ta Rust/cargo yok** (TEK-791 notu). Seçenek: VM'e rustup + VS Build Tools + NASM kurmak (uzun) ya da
  CI artifact'ını `gh run download` ile alıp VM'de denemek. Öneri: önce artifact yolu; derleme hatasını CI
  çıktısından düzelt. Bu işte CI sonucunu beklemek kabul ölçütünün parçasıdır.
- Tauri NSIS sessiz moddaki davranışlar (açık uygulamayı kapatma, kısayollar, `/D` ile güncelleme) şablon sürümüne
  bağlı: K0'da gerçek denemeyle doğrulanır, varsayım yapılmaz.
- Antivirüs/SmartScreen: imzasız, içinde başka exe taşıyan ve `%TEMP%`'e exe yazan program daha şüpheli görünebilir.
  VM'de Defender ile denenir; sorun olursa raporlanır (imzalama ayrı karar, para gerektirir).
- Boyut ~2× artar (~5-6 MB). Kabul edilebilir görüyorum.
- Kaldırıcı klasik NSIS görünümünde kalır (bu işin kapsamı dışı; istenirse ayrı iş).

## İş listesi (WinVMAgent, dal `agent/winvmagent/...`, `main` `44d12c5`'ten; sıralı)
| # | İş | Bitti ölçütü | Doğrulama |
|---|---|---|---|
| K0 | Keşif: VM'de v0.5.1 setup'ı `/S`, `/S /NS`, `/S /D=...`, uygulama açıkken `/S`, ikinci kez `/S` (onarım) ile dene; kayıt anahtarlarını ve kısayolları not et | Gerçek anahtar adları, bayrak davranışları raporda | Komut + `reg query` çıktıları |
| K1 | `setup/` iskeleti, `build.rs` (yük + sürüm + `asInvoker`), `/S` geçişi, `scripts/build-setup.ps1` | `setup.exe /S` iç kurulumu yapar, çıkış kodu doğru, UAC yok | VM: temiz kurulum `/S` |
| K2 | Durum tespiti + kurulum adımları + doğrulama + günlük + açık uygulama kapatma + kısayol | Tablodaki 5 durum doğru tanınır | VM senaryoları (aşağıda) |
| K3 | Arayüz (`setup/ui/`), tasarım düzeltmeleri 1-11, TR/EN, `/P` modu | Ekran görüntüleri tasarıma uygun, çevrimdışı çalışır | Her durumun ekran görüntüsü |
| K4 | `update.rs` `/P`'ye geçer; `release.yml` ve `ci.yml` güncellenir | CI yeşil; artifact üretilir | CI çalıştırma linki |
| K5 | Sürüm 0.6.0 (4 dosya), docs | Aşağıdaki docs güncel | `git diff` |
| K6 | VM test turu (aşağıdaki liste), sonra `main`'e `--no-ff` merge, `v0.6.0` annotated tag, push | `main` ve `v0.6.0^{}` SHA uzakta doğrulandı; release asset adı `TeknoTerm_0.6.0_x64-setup.exe` | `git ls-remote`, release linki |

Docs: `docs/MIMARI.md` "Paketleme" (yeni yapı, bayraklar, durum tablosu), `docs/GELISTIRME_VE_SURUM.md` (build
betiği, release adımları), `README.md` kurulum bölümü, `docs/DEGISIKLIKLER.md`, `docs/OZELLIKLER.md`.

### VM test listesi (rapora sonuç + ekran görüntüsü)
1. Temiz makine: çift tık → Hemen Kur; UAC yok; Başlat menüsü/masaüstü kısayolu seçime uygun; otomatik başlatma.
2. Özel klasöre kurulum; sonra güncelleme aynı klasörü kullanıyor.
3. v0.5.1 kuruluyken yeni setup'ı çift tıkla → "Güncelle 0.5.1 → 0.6.0"; `store.json`, `known_hosts.json`,
   Kimlik Bilgileri parolaları korunur; Uygulamalar listesinde tek kayıt, sürüm 0.6.0.
4. v0.5.1 güncelleyici yolu: v0.5.1 açıkken onun yaptığı gibi `setup.exe /S` (uygulama kapandıktan sonra) → kurulum
   biter, sürüm 0.6.0. (Yayınlanmış release gerekmez; betiği elle taklit et.)
5. Aynı sürümü yeniden kur (onarım); `TeknoTerm.exe` silinmişken onarım geri getiriyor.
6. Uygulama açıkken setup → uyarı ve "Kapat ve devam et".
7. `/P` modu: tıklamasız ilerleme, bitince uygulama açılıyor.
8. Daha yeni sürüm kuruluyken eski setup → sürüm düşürme uyarısı.
9. Windows Ayarlar'dan kaldır → klasör ve kısayollar gidiyor, `%APPDATA%\dev.teknolab.teknoterm` kalıyor; sonra
   yeniden kur.
10. Setup boyutu ve kurulum süresi; Defender uyarısı var mı.

## İzin
Kullanıcının sözü (TEK-793): "Kapsamlı bir plan çıkart ve uygulama işini WinVMAgent'a ver; WinVMAgent tag ve merge
çıkarsın." ve "Bunun için MINOR sürüm çıkarılsın, patch değil."
