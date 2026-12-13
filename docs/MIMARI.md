# Mimari

## Katmanlar
- **Arayüz** (`src/`): React + TypeScript + Tailwind (Vite). Terminal: xterm.js. Tauri `invoke` ile Rust'a konuşur.
- **Arka uç** (`src-tauri/src/`): Rust.
  - `lib.rs`: Tauri komut kaydı ve `open_url` (yalnız http/https, kabuğa vermeden varsayılan tarayıcıda açar).
  - `ssh.rs`: `russh` ile bağlantı, PTY kabuğu. Terminal verisi base64 olarak `ssh-data-<sid>` olayıyla, kapanış `ssh-close-<sid>` ile gelir. Komutlar: `ssh_connect/write/resize/disconnect`, `ssh_exec` (telemetri ve sunucu bilgisi, mevcut bağlantıda), `ssh_run` + `ssh_run_cancel` (snippet toplu çalıştırma: sunucu başına ayrı PTY'siz bağlantı, canlı çıktı olayı, zaman aşımı, iptal), `ssh_test` (bağlan-doğrula-kapat), `monitor_start/stop` (Dashboard canlı izleme: sunucu başına tek bağlantı, `/proc` okuma, kopunca yeniden dener). Kimlik doğrulama: parola, keyboard-interactive yedeği, SSH anahtarı.
  - `local.rs` (v0.6.5): yerel terminal. `portable-pty` (Windows'ta ConPTY). Komutlar: `local_open(shell, cols, rows)` (`shell` yalnız `auto|powershell|pwsh|cmd` sabit listesi; ön yüzden yol/argüman alınmaz; `auto` = PATH'te `pwsh.exe` varsa o, yoksa `powershell.exe`; çalışma klasörü `%USERPROFILE%`, `TERM=xterm-256color`), `local_start` (ön yüz dinleyicileri bağlayınca okuyucuyu başlatır; ConPTY'nin ilk imleç sorgusu `ESC[6n` kaybolmasın diye), `local_write`, `local_resize`, `local_close` (çocuğu öldürür). Durum ayrı `LocalSessions`'ta (`ssh::Sessions`'a karışmaz). **Olay adları SSH ile aynı** (`ssh-data-<sid>` base64, `ssh-close-<sid>`); böylece `onSshData`/`onSshClose` aynen çalışır (adlar genel değil ama değiştirmek kapsam dışı). Okuyucu bloklayıcı iş parçacığıdır; ConPTY'de çocuk bitince okuyucu EOF görmez, bu yüzden ayrı bir bekleyici iş parçacığı `child.wait()` ile kapanışı belirler (150 ms sonra oturumu haritadan siler → `master` düşer → okuyucu biter → `ssh-close` yayılır). Uygulama kapanırken (`RunEvent::Exit`) tüm yerel çocuklar öldürülür.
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

## Yerel terminal (ön yüz)
- `Tab.kind === "local"`; sekmenin `host` alanı sabit sözde kayıt `LOCAL_HOST` (`id: "__local__"`, `src/lib/local.ts`), **store'a yazılmaz**, yedeğe/Dashboard'a girmez. `TerminalView` bağlan/yaz/boyutlandır/kapat çağrılarını türe göre seçer (`localOpen/Start/Write/Resize/Close` ↔ `ssh*`). `SessionView` yerel sekmede yalnız `TerminalView` çizer (başlık/telemetri/SFTP/hızlı çubuk yok, `sshExec` çağrılmaz). `App.tsx`: sabit satır, "+" seçici ve palet girdisi, `canRun` yerelde kapalı. Ayar: `terminal.localShell`.
- Sürüm rozeti/güncelleme: `src/lib/update.ts` (paylaşılan durum: `useUpdate`, `checkOnce` açılışta bir kez, `recheck`, `newer`, `availableUpdate`); başlık rozeti ve Ayarlar > Güncelleme aynı durumu okur. Ayar: `general.checkUpdates`. Ayarlar bölüm seçimi `App.tsx`'te tutulur (`openSettings("update")`).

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
Kullanıcıya **tek dosya** gider: `TeknoTerm_<sürüm>_x64-setup.exe` (~5,9 MB). Bu dosya `setup/` projesidir (ayrı küçük Tauri 2 programı); içine Tauri'nin ürettiği NSIS kurulum dosyası (~2,6 MB) `include_bytes!` ile gömülüdür. İç NSIS ayrıca yayınlanmaz.
- **Üretim:** `scripts/build-setup.ps1` (yerelde ve CI'da aynı): `npm run tauri build` → iç NSIS (`src-tauri/target/release/bundle/nsis`) → `TEKNOTERM_PAYLOAD=<iç NSIS>` ile `cargo build --release --manifest-path setup/Cargo.toml` → `dist-setup/TeknoTerm_<sürüm>_x64-setup.exe`. Sürümün tek kaynağı `src-tauri/tauri.conf.json` (`setup/build.rs` okur). `TEKNOTERM_PAYLOAD` yoksa derleme açık hata verir.
- **Setup'ın işi:** arayüzü gösterir (WebView2; `setup/ui/`, çevrimdışı, elle yazılmış CSS, yerel `@fontsource` yazı tipleri), durumu kayıt defterinden bulur, iç NSIS'i `/S` ile çalıştırır, sonucu doğrular (çıkış kodu 0, `teknoterm.exe` var, `DisplayVersion` = yeni sürüm). Kayıt, kısayol, kaldırıcı ve yükseltme mantığı NSIS'te kalır; eski sürümlerle aynı kayıt kullanılır (çift kayıt yok).
- **Durum tespiti** (`HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\TeknoTerm`, `DisplayVersion` + `InstallLocation`; kaldırıcı `HKCU\Software\TeknoLAB\TeknoTerm` anahtarını geride bırakır, tek başına "kurulu" sayılmaz):

| Durum | Ana düğme | Klasör |
|---|---|---|
| Kurulu değil | Hemen Kur | Değiştirilebilir (varsayılan `%LOCALAPPDATA%\TeknoTerm`; `Program Files`/`Windows` ve yazılamayan yerler reddedilir) |
| Eski sürüm | Güncelle (`0.5.1 → 0.6.0`) | Kilitli, mevcut klasör |
| Aynı sürüm | Yeniden kur (onar) | Kilitli |
| Daha yeni sürüm | Bu sürümü yine de kur (uyarılı) | Kilitli |
| Uygulama açık | Kapat ve devam et | `WM_CLOSE`, 5 sn sonra sonlandırma (yalnız kurulum klasöründeki `teknoterm.exe`) |

- **Komut satırı:** (yok) arayüz · `/S` arayüzsüz, iç NSIS `/S`, çıkış kodu aynen (v0.5.1 güncelleyicisi bunu kullanır) · `/P` yalnız ilerleme, tıklamasız, bitince uygulamayı açar (v0.6.0+ güncelleyicisi, `update.rs`) · `/D=<yol>` ilk kurulumda iç NSIS'e (son argüman, tırnaksız). Test kancaları: `TEKNOTERM_SETUP_LANG=tr|en`, `TEKNOTERM_SETUP_DELAY_MS=<ms>` (ilerleme ekranını görmek için).
- **Yetki:** `setup/windows-manifest.xml` `asInvoker` (adında "setup" geçen manifestsiz exe'ye Windows UAC sorar; bu yüzden manifest şart). Manifest XML'ine yorum satırı koymayın: `tauri-winres` kaçış karakteri ekleyip manifesti bozuyor ("side-by-side yapılandırma hatalı").
- **Masaüstü kısayolu:** NSIS sessiz modda masaüstü ve Başlat menüsü kısayolunu her zaman oluşturur (`/NS` ikisini de kapatır). Setup, kullanıcının seçimine göre iç kurulumdan sonra masaüstü kısayolunu siler. Güncelleme/onarımda seçenek mevcut kısayol durumundan gelir.
- **WebView2 yoksa** (ya da arayüz açılamazsa): iç NSIS görünür (klasik sihirbaz) çalıştırılır; o WebView2'yi indirir.
- **Günlük:** `%TEMP%\TeknoTerm-setup.log` (adım, süre, çıkış kodu). Geçici dosyalar `%TEMP%\TeknoTerm-setup-<id>\` (kurulum sonunda silinir) ve `%TEMP%\TeknoTerm-setup-ui\` (WebView2 verisi, çıkışta silinir).
- **Veri:** kurulum/güncelleme/onarım/kaldırma `%APPDATA%\dev.teknolab.teknoterm` ve Windows Kimlik Bilgileri'ne dokunmaz.
- Tauri NSIS ayarları (`bundle.windows.nsis`): `installMode: currentUser`, `languages: ["Turkish"]`, başlık/yan görsel `src-tauri/installer/header.bmp` (150x57) ve `sidebar.bmp` (164x314), `startMenuFolder: TeknoTerm`; görseller `src-tauri/installer/*.svg` kaynaklarından `build-images.ps1` ile üretilir (Edge headless + PowerShell `System.Drawing`).
- Yayıncı bilgisi (`publisher: TeknoLAB`) Ayarlar, Uygulamalar'da görünür. Kod imzalama yok (SmartScreen uyarısı beklenir). Kaldırıcı klasik NSIS görünümünde kalır; "uygulama verilerini sil" kapalı gelir.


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
