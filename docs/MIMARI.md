# Mimari

## Katmanlar
- **Arayüz** (`src/`): React + TypeScript + Tailwind (Vite). Terminal: xterm.js. Tauri `invoke` ile Rust'a konuşur.
- **Arka uç** (`src-tauri/src/`): Rust.
  - `ssh.rs`: `russh` ile bağlantı, PTY kabuğu, `ssh_exec` (telemetri). Terminal verisi base64 olarak `ssh-data-<sid>` olayıyla, kapanış `ssh-close-<sid>` ile gelir.
  - `sftp.rs`: aynı bağlantı üzerinde `russh-sftp`. SFTP oturumu bağlantı başına bir kez açılıp `Session.sftp` içinde saklanır; kanal kapanmışsa önbellek boşaltılıp işlem bir kez yeniden denenir (`with_sftp!`). `sftp_chmod` yalnız izin bitlerini değiştirir.
  - `store.rs`: `store.json` (sunucular, snippet'ler) ve `keyring` ile gizli bilgiler.

## Arayüz notları
- Görünüm modu (split/terminal/files) global, `localStorage` anahtarı `teknoterm.layout`.
- Telemetri: aktif ve bağlı sekmede 5 sn'de bir `ssh_exec` ile (`/proc/loadavg`, `free`, `df`, `/proc/stat`). CPU %, iki örnek arası farktan hesaplanır; ilk örnekte "–".
- Ctrl+B terminal odaktayken çalışmaz (tmux/readline için bırakılır); Ctrl+L yalnız SFTP panelinde yol çubuğunu açar.
- Pano: `tauri-plugin-clipboard-manager`.

## Tema
- Durum `src/lib/theme.ts` içinde (`getMode`, `setMode`, `useTheme`); `<html>` üzerinde `dark`/`light` sınıfı ve `color-scheme`. `index.html` satır içi betiği açılışta uygular.
- Yüzey (`obsidian-*`) ve metin (`slate-*`) tonları CSS değişkenidir (`src/index.css`, `:root`/`.dark` ve `.light`). Vurgu ve durum **metinleri** için belirteç kullanılır: `text-accent`, `text-accent-strong`, `text-danger`, `text-success`, `text-info`, `text-warn`. Amber **dolgu** (butonlar, noktalar) `amberwarm-*` kalır ve iki temada aynıdır.
- Yeni renk eklerken: metin için belirteç, açık temada beyaz zemine karşı en az 4.5:1. Terminal şemaları `src/lib/terminalThemes.ts`.

## Form denetimleri
- `src/components/form/index.tsx`: `Checkbox`, `Switch`, `Segmented`, `Select`, `Combobox`, `Field`, `PasswordInput`. Yeni formlarda yerel `<input type="checkbox|radio">`, `<select>`, `<datalist>` kullanılmaz (gizli `sr-only` input'lar yalnız bu dosyada).
- Açılır listeler `createPortal` ile `document.body`'ye çizilir (modal içinde kesilmez); Esc katmanı `useEscLayer` (`Dialogs.tsx`) ile yönetilir.
- Sunucu gizli bilgisi: keyring kaydı `Host.secretKind` ile (`password` / `passphrase`) etiketlenir; tür değişince eski kayıt silinir. `ssh_test(host, secret, useStored)` bağlantıyı dener, kaydetmez.

## Paketleme
- Yalnız **NSIS** kurulum dosyası üretilir (`bundle.targets: ["nsis"]`); MSI kaldırıldı.
- `bundle.windows.nsis`: `installMode: currentUser` (yönetici izni yok, `%LOCALAPPDATA%\TeknoTerm`), `languages: ["Turkish"]` (dil seçici yok), başlık/yan görsel `src-tauri/installer/header.bmp` (150x57) ve `sidebar.bmp` (164x314), `startMenuFolder: TeknoTerm`.
- Görseller `src-tauri/installer/*.svg` kaynaklarından `build-images.ps1` ile üretilir (Edge headless + PowerShell `System.Drawing`, 24-bit BMP, ek bağımlılık yok). Çalıştırma: `powershell -ExecutionPolicy Bypass -File src-tauri/installer/build-images.ps1`.
- Yayıncı bilgisi (`publisher: TeknoLAB`, açıklama, ana sayfa) Ayarlar, Uygulamalar'da görünür. Kod imzalama yok (SmartScreen uyarısı beklenir).
- Kaldırıcıda "uygulama verilerini sil" kapalı gelir; Windows Kimlik Bilgileri'ndeki parolalar silinmez.

## Veri saklama
- `%APPDATA%\dev.teknolab.teknoterm\store.json`: sunucu ve snippet listesi (parola YOK).
- `known_hosts.json`: aynı klasörde, `host:port -> açık anahtar`. TOFU: ilk bağlantıda kaydedilir, değişirse reddedilir. Meşru değişimde ilgili kaydı elle sil.
- Parola / anahtar parolası: Windows Kimlik Bilgileri Yöneticisi (servis `teknoterm`, kullanıcı = sunucu id).

## Bilinen kısıtlar (beta)
- Büyük dosya aktarımında ilerleme çubuğu yok.
- Tunnel (port yönlendirme) henüz yok.
- Metin editörü 1 MB üstü dosyaları açmaz.
- Yalnızca Windows için paketlenir (kod çapraz platform olabilir, test edilmedi).
