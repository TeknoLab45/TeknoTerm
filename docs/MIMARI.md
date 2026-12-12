# Mimari

## Katmanlar
- **Arayüz** (`src/`): React + TypeScript + Tailwind (Vite). Terminal: xterm.js. Tauri `invoke` ile Rust'a konuşur.
- **Arka uç** (`src-tauri/src/`): Rust.
  - `lib.rs`: Tauri komut kaydı ve `open_url` (yalnız http/https, kabuğa vermeden varsayılan tarayıcıda açar).
  - `ssh.rs`: `russh` ile bağlantı, PTY kabuğu. Terminal verisi base64 olarak `ssh-data-<sid>` olayıyla, kapanış `ssh-close-<sid>` ile gelir. Komutlar: `ssh_connect/write/resize/disconnect`, `ssh_exec` (telemetri ve sunucu bilgisi, mevcut bağlantıda), `ssh_run` + `ssh_run_cancel` (snippet toplu çalıştırma: sunucu başına ayrı PTY'siz bağlantı, canlı çıktı olayı, zaman aşımı, iptal), `ssh_test` (bağlan-doğrula-kapat), `monitor_start/stop` (Dashboard canlı izleme: sunucu başına tek bağlantı, `/proc` okuma, kopunca yeniden dener). Kimlik doğrulama: parola, keyboard-interactive yedeği, SSH anahtarı.
  - `sftp.rs`: aynı bağlantı üzerinde `russh-sftp`. SFTP oturumu bağlantı başına bir kez açılıp `Session.sftp` içinde saklanır; kanal kapanmışsa önbellek boşaltılıp işlem bir kez yeniden denenir (`with_sftp!`). `sftp_chmod` yalnız izin bitlerini değiştirir.
  - `store.rs`: `store.json` (sunucular, snippet'ler) ve `keyring` ile gizli bilgiler (`store_load/save`, `secret_set/has/delete`).
- **Önemli arayüz dosyaları:** `App.tsx` (sekmeler, sidebar, üst başlık), `SessionView.tsx` (oturum başlığı, telemetri), `ServerInfo.tsx` (sunucu bilgi kartı), `TerminalView.tsx`, `SftpPanel.tsx`, `SnippetsPage.tsx` + `BashEditor.tsx`, `Dashboard.tsx`, `HostForm.tsx`, `form/` (ortak denetimler), `src/lib/` (`api.ts` Tauri çağrıları, `icons.ts`, `theme.ts`, `terminalThemes.ts`, `status.ts`).
- **Paketler:** `@tabler/icons-react` (ikonlar), `@xterm/*` (terminal, `addon-web-links` 0.11.0'a sabit), `tauri-plugin-clipboard-manager`, `tauri-plugin-dialog`.

## Arayüz notları
- Görünüm modu (split/terminal/files) global, `localStorage` anahtarı `teknoterm.layout`.
- Sunucu bilgi kartı: bağlantı başına bir kez tek `ssh_exec` ile hostname, çekirdek, mimari, yerel/Tailscale/WAN IP (`api.ipify.org`) sorulur.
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

## Ayarlar
- Depo: `src/lib/settings.ts` (`getSettings`, `setSettings(bölüm, yama)`, `resetSection`, `replaceSettings`, `useSettings`); `theme.ts` ile aynı `useSyncExternalStore` kalıbı. Tip `Settings` (`src/types.ts`), bölümler: `general`, `appearance`, `terminal`, `connection`, `files`.
- Kayıt tek `localStorage` anahtarında: `teknoterm.settings` (`{version: 1, settings}`). Okurken `sanitize()` her alanı `RULES` doğrulayıcısından geçirir; bilinmeyen alan atılır, geçersiz değer varsayılana düşer. Yeni ayar eklerken `Settings` tipi + `DEFAULTS` + `RULES` birlikte güncellenir.
- Tema `teknoterm.theme` anahtarında kalır (`index.html` satır içi betiği React'ten önce okur); ayarlar sayfası `theme.ts`'i kullanır.
- Göç: `teknoterm.settings` yoksa ilk açılışta eski `teknoterm.sidebar`, `teknoterm.runTimeout`, `teknoterm.dashInterval` değerleri taşınır. Eski anahtarlar silinmez ama artık okunmaz.
- Uygulama yerleri: `TerminalView` (xterm seçenekleri; değişince `term.options.X` + `fit()`, oturum kopmaz), `SessionView` ve `Dashboard` (aynı `connection.refreshSec`), `SnippetsPage` (`snippetTimeout`), `SftpPanel` (`showHidden`, `confirmDelete`), `HostForm` (yeni sunucu varsayılanları), `App` (açılış sayfası, kenar çubuğu, kapatma onayı, çok satırlı komut onayı).
- Belge düzeyi: `appearance.reduceMotion` → `<html class="reduce-motion">`; `appearance.scale` → `getCurrentWebview().setZoom()` (yetki `core:webview:allow-set-webview-zoom`; CSS `zoom` xterm ölçülerini bozacağı için kullanılmadı).
- Sayfa: `src/components/settings/` (`SettingsPage` + bölüm başına dosya). Sekme, `App.tsx` içinde Snippetler ile aynı "özel sayfa sekmesi" mekanizmasıdır (`PAGE_IDS`, `openPages`); yeni tek örnekli sayfa eklemek için `PAGE_IDS`'e kimlik eklenir ve `pageLabel()` içine başlığı yazılır.
- Rust: `known_hosts_list` / `known_hosts_delete` (Güvenlik bölümü), `open_data_dir` (Hakkında). Parola temizleme mevcut `secret_delete` ile sunucu başına yapılır.
- Dil seçici `general.lang` değerini kaydeder ve arayüz yeniden başlatmadan değişir (bkz. "Dil (i18n)").

## Yedekleme (dışa/içe aktarma)
- Dosya: `.teknoterm.json` (`format: "teknoterm-backup"`, `version: 1`, `app`, `createdAt`, `settings`, `theme`, isteğe bağlı `hosts`, `snippets`, `knownHosts`, `secrets`). Her bölüm isteğe bağlıdır; dosyada olmayan bölüm atlanır.
- `secrets` alanı: `{kdf: "argon2id", m, t, p, salt, nonce, cipher: "aes-256-gcm", data, count, keyFiles}`. `data` = şifreli `{sunucuId: {secret?, keyFile?: {name, content(base64)}}}`. Anahtar Argon2id ile dışa aktarma parolasından türetilir (varsayılan m=64 MiB, t=3, p=1; okurken m ≤ 256 MiB, t ≤ 10, p ≤ 4 sınırı). Yanlış parola ile bozuk dosya aynı hatayı verir.
- Kod: Rust `src-tauri/src/backup.rs` (şifreleme, keyring okuma/yazma, anahtar dosyaları `app_data_dir/keys/<id>_<ad>`, dosya yazımı tmp+rename, 20 MB sınırı, `.json` uzantı denetimi); arayüz `src/lib/backup.ts` (gövde hazırlama, alan doğrulama, birleştirme), `src/components/settings/Backup.tsx` (pencereler).
- İçe aktarma sırası: parola doğrulama → birleştirme hesabı → gizli bilgileri yaz (eski id → yeni id haritası) → listeyi kaydet → bilinen anahtarlar → ayarlar.
- Bilinen kısıtlar: "Değiştir" kipi eski sunucuların keyring kayıtlarını silmez (artık kayıt kalır; Güvenlik > parolaları temizle ile silinir). İçe aktarılan anahtar dosyaları kullanıcı klasöründe düz saklanır (ek ACL yok). Bilinen anahtarlar şifrelenmez (herkese açık anahtarlardır). Windows dışında keyring sınanmadı.

## Dil (i18n)
- Kütüphanesiz: `src/lib/i18n.ts` (`t`, `useT`, `tj`, `locale`) + sözlük parçaları `src/lib/i18n/*.ts`. Her girdi `"anahtar": ["Türkçe", "English"]` çiftidir (`def()` ile tip güvenli); bir dil eksik kalamaz, olmayan anahtar derlemede (`tsc`) hata verir. Türkçe kaynak dildir.
- Dil `settings.general.lang` içinde; `t()` anlık değeri okur. Bileşenler `const t = useT()` çağırır (ayar deposuna abone olur), böylece dil değişince yeniden çizilir.
- Yer tutucu: metinde `{ad}`, çağrıda `t("anahtar", { ad })`. Parçası JSX olan (kalın, düğme, `<code>`) metinler için `tj("anahtar", { ad: <b>..</b> })`.
- **Metin ekleme kuralı:** JSX'te, `title`/`placeholder`/`label` özniteliklerinde, `notify`/`confirm`/`prompt` çağrılarında ve menü öğelerinde düz Türkçe ya da İngilizce metin yazılmaz; ilgili dosya alanındaki sözlük parçasına (`app`, `common`, `hosts`, `session`, `sftp`, `snippets`, `dash`, `settings`) çift olarak eklenir. Modül düzeyindeki sabitlerde metin tutulmaz (dil değişince eskir); anahtar tutulup çizimde `t()` çağrılır. Veri olarak saklanan değerler (ör. varsayılan grup adı "GENEL") çevrilmez.
- Çevrilmeyenler: Rust'tan gelen hata/durum mesajları, kurulum (NSIS) ve sunucudan gelen metinler Türkçe kalır. Teknik terimler (CPU, RAM, Disk, Download, Upload, Uptime, Ping, Dashboard) iki dilde aynıdır.
- Denetim: `grep -rnP "[çğıöşüÇĞİÖŞÜ]" src --include=*.tsx` yalnız yorum, dil adları ve yazı tipi örnek metnini göstermelidir.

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
- Derleme: bu makinede NASM yoksa `cargo check`/`tauri dev` için `AWS_LC_SYS_PREBUILT_NASM=1` ortam değişkeni gerekir (aws-lc-sys).
- Arayüz ölçeği WebView yakınlaştırmasıdır; pencere minimum boyutu (1100 px) ölçekle birlikte etkin alanı küçültür.
- Büyük dosya aktarımında ilerleme çubuğu yok.
- Tunnel (port yönlendirme) henüz yok.
- Metin editörü 1 MB üstü dosyaları açmaz.
- Dashboard ve toplu çalıştırma yalnız Linux sunucularda (`/proc`); etkileşimli komutlar toplu çalıştırmada çalışmaz.
- Sabitli sekmeler ve sıra kaydedilmez (açılışta geri gelmez).
- Yalnızca Windows için paketlenir (kod çapraz platform olabilir, test edilmedi).
