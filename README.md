# TeknoTerm

Hafif, hızlı Windows SSH & SFTP istemcisi. Tauri 2 (Rust) + React + Tailwind + xterm.js.

**Durum: beta.** Önce kendi kullanımımız için; isteyen de kullanabilir.

## Özellikler
- Sekmeli SSH terminali (xterm.js, tam PTY, yeniden boyutlandırma)
- Sunucu listesi, gruplar, arama, Ctrl+K komut paleti
- Parola ya da SSH anahtarı ile giriş; parolalar Windows Kimlik Bilgileri Yöneticisi'nde saklanır
- SFTP dosya yöneticisi: listele, yükle, indir, sil, yeniden adlandır, yeni klasör, metin düzenle (`.bak` yedeği), Gezgin'den sürükle-bırak
- Snippet'ler (kayıtlı komutlar)
- Sunucu telemetrisi (yük, RAM, disk, ping, uptime)
- İlk bağlantıda sunucu anahtarı kaydedilir (TOFU); değişirse bağlantı reddedilir

## Geliştirme
Gereksinimler: Node 20+, Rust (stable), Windows'ta WebView2.

```
npm install
npm run tauri dev      # geliştirme
npm run tauri build    # kurulum dosyaları (NSIS/MSI)
```

## Sürüm çıkarma
`v*` biçiminde tag atılınca GitHub Actions (`.github/workflows/release.yml`) Windows için derler ve kurulum dosyalarını Release'e ekler:

```
git tag v0.1.0 && git push origin v0.1.0
```

Ayrıntı: [docs/README.md](docs/README.md)
