# TeknoTerm

Hafif, hızlı Windows SSH & SFTP istemcisi. Tauri 2 (Rust) + React + Tailwind + xterm.js.

## Özellikler
- Sekmeli SSH terminali (xterm.js, tam PTY, yeniden boyutlandırma)
- Sunucu listesi, gruplar, arama, Ctrl+K komut paleti
- Parola ya da SSH anahtarı ile giriş; parolalar Windows Kimlik Bilgileri Yöneticisi'nde saklanır
- SFTP dosya yöneticisi: listele, yükle, indir, sil, yeniden adlandır, yeni klasör, metin düzenle (`.bak` yedeği), Gezgin'den sürükle-bırak
- Snippet'ler (kayıtlı komutlar)
- Ayarlar sekmesi (dişli düğme ya da `Ctrl+,`): terminal yazı tipi/imleç/renk şeması, tema, arayüz ölçeği, veri yenileme süresi (1–10 sn), dosya ve güvenlik ayarları, bilinen sunucu anahtarlarını yönetme, Türkçe/İngilizce arayüz dili (anında değişir), dışa/içe aktarma (ayarlar, snippetler, sunucular; parolalar ve anahtarlar yalnız parolayla şifreli)
- Sunucu telemetrisi (yük, RAM, disk, ping, uptime)
- İlk bağlantıda sunucu anahtarı kaydedilir (TOFU); değişirse bağlantı reddedilir

## Kurulum
1. [Releases](https://github.com/TeknoLab45/TeknoTerm/releases) sayfasından `TeknoTerm_<sürüm>_x64-setup.exe` dosyasını indirin.
2. Çalıştırın. **Yönetici izni gerekmez**; program yalnız sizin kullanıcınız için kurulur (`%LOCALAPPDATA%\TeknoTerm`). Adım adım sihirbaz yok: **Hemen Kur**'a tıklamanız yeter. Aynı dosya durumu kendisi tanır: kurulu değilse kurar, eski sürüm kuruluysa **Güncelle** (ayarlarınız ve sunucularınız korunur), aynı sürüm kuruluysa **Yeniden kur (onar)** der. TeknoTerm açıksa kapatmayı önerir. Arayüz sistem diline göre Türkçe ya da İngilizcedir.
3. Windows SmartScreen "Bilinmeyen yayıncı" uyarısı verirse **Ek bilgi, ardından Yine de çalıştır** deyin (kurulum dosyası henüz kod imzalı değil).

Kaldırma: Ayarlar, Uygulamalar, TeknoTerm. "Uygulama verilerini sil" işareti varsayılan **kapalıdır**; sunucu listeniz ve snippet'leriniz (`%APPDATA%\dev.teknolab.teknoterm`) korunur. Windows Kimlik Bilgileri'ndeki parolalar kaldırmada silinmez. Eski sürüm (v0.1/v0.2, NSIS ya da MSI) kuruluysa yeni kurulum önce onu kaldırmayı önerir; verileriniz korunur.

## Geliştirme
Gereksinimler: Node 20+, Rust (stable), Windows'ta WebView2.

```
npm install
npm run tauri dev      # geliştirme
npm run tauri build    # yalnız iç NSIS paketi
powershell -File scripts/build-setup.ps1   # kullanıcıya giden kurucu (dist-setup/)
```

## Sürüm çıkarma
`v*` biçiminde tag atılınca GitHub Actions (`.github/workflows/release.yml`) Windows için kurucuyu derler ve Release'e tek dosya (`TeknoTerm_<sürüm>_x64-setup.exe`) olarak ekler:

```
git tag v0.1.0 && git push origin v0.1.0
```

Ayrıntı: [docs/README.md](docs/README.md)
