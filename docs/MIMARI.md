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

## Veri saklama
- `%APPDATA%\dev.teknolab.teknoterm\store.json`: sunucu ve snippet listesi (parola YOK).
- `known_hosts.json`: aynı klasörde, `host:port -> açık anahtar`. TOFU: ilk bağlantıda kaydedilir, değişirse reddedilir. Meşru değişimde ilgili kaydı elle sil.
- Parola / anahtar parolası: Windows Kimlik Bilgileri Yöneticisi (servis `teknoterm`, kullanıcı = sunucu id).

## Bilinen kısıtlar (beta)
- Büyük dosya aktarımında ilerleme çubuğu yok.
- Tunnel (port yönlendirme) henüz yok.
- Metin editörü 1 MB üstü dosyaları açmaz.
- Yalnızca Windows için paketlenir (kod çapraz platform olabilir, test edilmedi).
