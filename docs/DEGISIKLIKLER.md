# Değişiklikler

## 2026-12-25 — TEK-876 — Coder — Hakkında ekranı kısayol listesi iyileştirmesi (skill denemesi)
- `src/components/settings/About.tsx`: kısayollar anlamsal liste, her tuş ayrı `kbd`, eylem solda; kontrast artırıldı. Mantık/metin aynı. `npm run build` geçti. Ayrıntı: `docs/DENEME_SKILL_TASTE_IMPECCABLE.md`.

## 2026-12-13 — TEK-825 — GLMHomePi — v0.6.10 sürüm rozetine tıklayınca güncelleme denetimi
- `src/App.tsx`: başlıktaki sürüm rozeti (`vX.Y.Z`) düğme oldu. Tıklayınca güncelleme denetlenir; denetim bitene kadar rozetin içinde dönen (animasyonlu) yükleyici gösterilir, sürüm yazısı o sırada gizlenir. Ardından 1,5 sn sonuç görünür: yeşil onay (güncelsiniz) ya da kırmızı uyarı (hata; ayrıntı Ayarlar > Güncelleme'de). Yeni sürüm varsa mevcut kehribar güncelleme rozeti yine yanında çıkar. Denetim sırasında tıklama kapalı; "hareketi azalt" ayarında döner animasyon kapatılır.
- `src/lib/update.ts`: `recheck()` artık denetimin başarılı olup olmadığını döner. `src/lib/i18n/settings.ts`: `upd.badgeCheckTip`, `upd.latestShort` metinleri.
- Sürüm 0.6.9 → 0.6.10 (PATCH). Test: `npm run build` geçti; arayüz elle denenmedi (etkileşimli ekran yok).
- Açıklamadaki "merge yap": bu ajan main'e merge yapamaz; dal `agent/glmhomepi/a32773801a64`'e push edildi, merge Coder'a bırakıldı.

## 2026-12-13 — TEK-823 — WinVMAgent — v0.6.9 terminal bağlantıları Ctrl+tık ile açılır
- **Tasarım kararı:** düz sol tık artık bağlantıyı açmaz (seçim/imleç tıklamaları yanlışlıkla tarayıcı açıyordu). **Ctrl+sol tık** (macOS'ta Cmd) doğrudan tarayıcıda açar; VS Code ve Windows Terminal ile aynı alışkanlık. Modal eklenmedi: sağ tık menüsünde zaten "Bağlantıyı tarayıcıda aç" ve "Bağlantıyı kopyala" var, ek modal tek tık akışını yavaşlatırdı.
- `src/components/TerminalView.tsx`: `WebLinksAddon` etkinleştirici `e.button === 0 && (e.ctrlKey || e.metaKey)` koşuluna bağlandı. Üzerine gelince alt çizgi aynen çıkar.
- Sürüm 0.6.8 → 0.6.9 (PATCH). Test: `npm run build`; arayüz elle denenmedi.

## 2026-12-13 — TEK-819 (ana: TEK-813) — WinVMAgent — v0.6.8 canlı sürükleme, düzenlenen sunucunun açık sekmeleri
- **Kenar çubuğu sürükleme:** sürüklerken liste canlı yeniden sıralanır (`preview` durumu, `applyDrop` ile `hostOrder.ts`), diğer satırlar/gruplar FLIP ile 150 ms kayar (kütüphanesiz), imleci takip eden yarı saydam kopya ve listede kesik çerçeveli yer tutucu. Çizgi göstergesi kalktı. `persist` yalnız bırakınca; Esc, pointercancel ya da liste dışında bırakma iptal eder. Aynı hedefte yeniden hesap yok. Grup sürüklemede hedef, grup kabının üst/alt yarısıdır.
- **Sunucu düzenleme (`saveHost`):** aynı `host.id`'li açık sekmelerde `tab.host` yeni kayıt olur; kimlik doğrulama (auth, kullanıcı, anahtar yolu, parola) değiştiyse `tab.secret` silinir (yeni parola "hatırlama" kapalıysa onunla değişir). Bağlı olmayan (`error`/`closed`) sekme, bağlantı alanı (host, port, user, auth, keyPath, parola) değiştiyse kendiliğinden `reconnectTab`; yalnız ad/grup değişimi yeniden bağlamaz. `online`/`connecting` sekme kesilmez; bağlantı alanı değiştiyse bir kez toast (`host.editLiveNote`).
- Sürüm 0.6.7 → 0.6.8 (PATCH). Test: `npm run build` geçti; arayüz elle denenmedi (etkileşimli ekran yok).

## 2026-12-13 — TEK-815 (ana: TEK-813) — WinVMAgent — v0.6.7 parola alanında çift göz ikonu
- `src/index.css`: `input::-ms-reveal, input::-ms-clear { display: none; }`. WebView2'nin kendi parola göster düğmesi `PasswordInput`'un ikonunun yanında ikinci göz olarak çıkıyordu (TEK-814 madde 9 v0.6.6'ya girmemişti). `PasswordInput` değişmedi.
- Sürüm 0.6.6 → 0.6.7 (PATCH). Test: `npm run build`; arayüz elle denenmedi.
- Lead'in güncel planı (`docs/PLAN_SNIPPETS_SIDEBAR_IYILESTIRME.md`, madde 9 ekli) dala alındı.

## 2026-12-13 — TEK-814 (ana: TEK-813) — WinVMAgent — v0.6.6 snippets iyileştirmeleri, kenar çubuğu sürükle-bırak ve animasyon
- **Snippets:** çalıştırma onayında script içeriği kalktı; script adı + sunucu listesi (ad + soluk `user@host`) gösterilir (onayın çıkma koşulu aynı). Çalıştırınca sunucu seçimi temizlenir (iptalde korunur). Çıktısız kartta chevron ve kopyala düğmesi yok, "çıktı yok" yazar. Ad alanında Enter kaydeder. Ctrl+S sayfanın her yerinde kaydeder (`active` prop'u, `window` dinleyicisi, diyalogda atlanır; `BashEditor`'a `onSave` geçilmez). "+ Yeni" dolu kehribar.
- **Kenar çubuğu:** sunucuları sürükleyerek sırala, gruplar arası taşı (grup değişir), grup başlığını sürükleyip grupları sırala. Pointer tabanlı (`startHostDrag`), saf yardımcılar `src/lib/hostOrder.ts` (`moveHost`, `moveGroup`), `persist` yalnız bırakınca. Arama doluyken kapalı. Aç/kapa artık 200ms genişlik animasyonu; kapalıyken `inert` + `aria-hidden`. `Modal` köküne `role="dialog"` eklendi.
- Sürüm 0.6.5 → 0.6.6 (PATCH). Test: `npm run build` geçti; `hostOrder` yardımcıları Node ile denendi; arayüz elle denenmedi (bkz. `docs/OZELLIKLER.md` "Doğrulama notları"). `src-tauri/Cargo.lock` repoda izlenmediği için sürümü yalnız `Cargo.toml`'da.

## 2026-12-13 — TEK-813 — Lead — snippets ve kenar çubuğu iyileştirme planı (kod değişikliği yok)
- `docs/PLAN_SNIPPETS_SIDEBAR_IYILESTIRME.md`: çalıştırma onayında script içeriği yerine ad + sunucu listesi, çalıştırınca seçimi temizleme, çıktısız kartta "çıktı yok", ad alanında Enter ve sayfa genelinde Ctrl+S, kenar çubuğunda sunucu/grup sürükle-bırak (sıra = `store.hosts` dizisi), aç/kapa animasyonu, turuncu "+ Yeni". Hedef v0.6.6, uygulayan WinVMAgent.

## 2026-12-13 — TEK-811 (ana: TEK-802) — WinVMAgent — v0.6.5 sürüm rozeti, açılışta güncelleme denetimi, yerel terminal
- **Sürüm rozeti:** başlıkta "beta" yerine `vX.Y.Z` (`getVersion()`). Açılışta bir kez sessiz `updateCheck()` (hata yutulur); yeni sürüm varsa kehribar güncelleme rozeti, tıklayınca Ayarlar > Güncelleme açılır, sonuç yeniden sorulmaz. Ortak durum `src/lib/update.ts` (`newer` oraya taşındı). Ayar `general.checkUpdates` (varsayılan açık, Ayarlar > Güncelleme).
- **Yerel terminal:** kenar çubuğunda sabit "Yerel terminal" satırı (ekle/sil yok, store'a yazılmaz, çoklu sekme, yalnız terminal). Rust `src-tauri/src/local.rs` + `portable-pty` (ConPTY): `local_open/start/write/resize/close`, kabuk sabit listeden (`auto|powershell|pwsh|cmd`), olaylar mevcut `ssh-data-/ssh-close-` adlarıyla. Ayarlar > Terminal > "Yerel kabuk". Sekme/uygulama kapanınca çocuk süreç öldürülür.
- Plana göre fark: 4 komuta ek olarak `local_start` eklendi (okuyucu, dinleyiciler bağlanmadan çıktı yayıp ConPTY'nin ilk imleç sorgusunu kaybetmesin).
- Sürüm 0.6.4 → 0.6.5 (PATCH). Test: `npm run build` ve `cargo check` geçti; ConPTY davranışı ayrı deneme programıyla doğrulandı; arayüz elle denenmedi. Ayrıntı: `docs/OZELLIKLER.md` "Doğrulama notları".

## 2026-12-13 — TEK-802 — Lead — sürüm rozeti ve yerel terminal planı (kod değişikliği yok)
- `docs/PLAN_SURUM_ROZETI_YEREL_TERMINAL.md`: başlıkta "beta" yerine sürüm, açılışta sessiz güncelleme denetimi ve rozet (tık → Ayarlar > Güncelleme); kenar çubuğunun başında sabit "Yerel terminal" satırı (ekle/sil yok, çoklu sekme, `portable-pty`/ConPTY, yalnız terminal). Hedef v0.6.5, uygulayan WinVMAgent.

## 2026-12-12 — TEK-803 — BatuPC — v0.6.4 arka plana ızgara çizgileri
- Gemini taslağındaki 96px ızgara çizgileri (`.ambient-grid-lines`) v0.6.2'de atlanmıştı; eklendi (`src/index.css` `.amb-grid`, boş ekran; ana alanda `.amb-surface` içinde kenarlara doğru sönen ızgara).
- Boş ekran nokta deseni taslağın değerlerine getirildi (24px, daha görünür). Koyu: nokta .075, çizgi .022; açık: nokta .10, çizgi .045 (`--amb-dot`, `--amb-line`).
- "Arka plan efektleri" kapalıyken ızgara da gizlenir. Sürüm 0.6.3 → 0.6.4 (PATCH).

## 2026-12-12 — TEK-805 — WinVMAgent — v0.6.3 sunucu anahtarı değişti hatasında tek tıkla temizleme
- Sunucu anahtarı değiştiğinde terminaldeki hata ekranına "Eski anahtarı sil ve yeniden bağlan" butonu eklendi (`src/components/TerminalView.tsx`): kayıtlı `host:port` girdisini `known_hosts.json` içinden siler (`known_hosts_delete`), ardından yeniden bağlanır (TOFU ile yeni anahtar kaydedilir).
- `src-tauri/src/ssh.rs`: hata metni `[HOSTKEY_CHANGED]` işaretiyle başlar (arayüz işareti tanır, kullanıcıya göstermez). Çeviri: `term.clearHostKey`.
- Not: Uygulama kendi `known_hosts.json` dosyasını kullanır; sistemin `~/.ssh/known_hosts` dosyasına dokunmaz.
- Sürüm 0.6.2 → 0.6.3 (PATCH). Test: `npm run build` geçti; arayüz elle denenmedi.

## 2026-12-12 — TEK-804 (ana: TEK-803) — BatuPC — v0.6.2 kehribar sis arka planlar, kapatma uyarısı düzeltmesi
- `src/index.css`: CSS değişkenli `amb-*` sınıfları (koyu + açık); boş ekran yeniden tasarlandı (amblem, Ctrl+K, "Komut paleti" / "Sunucu ekle" çipleri), ana alan, kenar çubukları, başlık ve modallar. Terminal, SFTP, editör, inputlar düz.
- Ayarlar > Görünüm > "Arka plan efektleri" (varsayılan açık, `html.no-ambient`).
- Hata düzeltmesi: bağlı sekmeler kapatılsa da programı kapatırken "açık bağlantı var" uyarısı çıkıyordu; kapanan sekmelerin eski durumu sayılıyordu. Artık yalnız açık sekmeler sayılır (`src/App.tsx` `closeWindow`).
- Sürüm 0.6.1 → 0.6.2 (PATCH).

## 2026-12-12 — TEK-803 — Lead — ambient arka plan planı (kod değişikliği yok)
- `docs/PLAN_AMBIENT_ARKA_PLAN.md`: Gemini taslağındaki "Kehribar Sis" arka planın CSS değişkenli (koyu/açık) uyarlaması; boş ekran, ana alan, kenar çubukları, başlık, modallar; Ayarlar > Görünüm'de aç/kapa; v0.6.2. Taslak `design/ambient-arka-plan-gemini.html`.

## 2026-12-12 — TEK-800 (ana: TEK-793) — WinVMAgent — v0.6.1 uygulama içi güncelleme düzeltmesi
- Hata: Ayarlar > Güncelleme > "İndir ve güncelle" uygulamayı kapatıyor, kurulum olmuyordu. Kök neden: güncelleyici `powershell.exe`'yi `CREATE_NO_WINDOW | DETACHED_PROCESS` ile başlatıyor; bu bayrak birleşimiyle PowerShell `-Command` betiğini çalıştırmadan çıkış kodu 0 ile bitiyor (v0.5.1 ve v0.6.0'da aynı). Ölçüm ve kanıt: `docs/TEST_TEK_TIK_KURULUM.md` "TEK-800".
- Düzeltme (`src-tauri/src/update.rs`): bayraklar `CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP`. Sürüm 0.6.0 → 0.6.1 (PATCH).
- Kurulu v0.5.1 ve v0.6.0 güncelleyicileri değiştirilemez: bu sürümlerden 0.6.1'e geçiş için tek seferlik yol kurucuyu elle indirip çift tıklamaktır. Düğme 0.6.1'den sonraki sürümler için çalışır.

## 2026-12-12 — TEK-799 (ana: TEK-793) — WinVMAgent — v0.6.0 tek tıkla kurucu
- Sürüm 0.5.1 → 0.6.0 (MINOR, kullanıcının açık isteği): `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`.
- Yeni `setup/` (ayrı küçük Tauri 2 programı): Tauri NSIS paketini gömer, WebView2 arayüzüyle tek tıkla kurar; ilk kurulum / güncelleme / onarım / sürüm düşürme / uygulama açık durumlarını kayıt defterinden tanır. `/S` arayüzsüz (çıkış kodu aynen, v0.5.1 güncelleyicisi için), `/P` yalnız ilerleme, `/D=` klasör. `asInvoker` manifesti (UAC yok). Arayüz çevrimdışı, uygulamanın amber/obsidian renkleriyle, TR/EN. Gemini taslağındaki uydurma günlük/boyut/süre metinleri kaldırıldı.
- `scripts/build-setup.ps1`: iç NSIS + setup → `dist-setup/TeknoTerm_<sürüm>_x64-setup.exe` (~5,9 MB). `release.yml` artık `tauri-action` yerine bu betiği ve `gh release create`'i kullanır (tek asset). `ci.yml`: `cargo check` (setup) ve `workflow_dispatch` ile "setup-artifact".
- `src-tauri/src/update.rs`: güncelleyici `setup.exe /P` çalıştırır (kurucu yeni sürümü kendisi açar; hata olursa eski uygulama yeniden açılır).
- K0 ölçümleri ve VM test sonuçları: `docs/TEST_TEK_TIK_KURULUM.md`. Defender bu VM'de kapalı olduğundan SmartScreen/Defender denenemedi.

## 2026-12-12 — TEK-793 — Lead — tek tıkla kurulum planı (kod değişikliği yok)
- `docs/PLAN_TEK_TIK_KURULUM.md`: Tauri NSIS kurulumu değişmeden, önüne WebView2 arayüzlü küçük setup exe (NSIS içine gömülü); ilk kurulum/güncelleme/onarım tespiti, `/S` geriye uyumu, `/P` güncelleme modu, v0.6.0. Tasarım taslağı `design/kurulum-ui-gemini.html`.

## 2026-12-12 — TEK-791 — WinVMAgent — v0.5.1 Ayarlar > Güncelleme (GitHub, tek tık)
- Ayarlar'a **Güncelleme** bölümü: yüklü sürüm, "Denetle" (GitHub Releases'teki son sürüm), yeni sürümde notlar + **"İndir ve güncelle"**: `*-setup.exe` indirilir, uygulama kapanır, kurulum sessiz (`/S`) çalışır, yeni sürüm otomatik açılır. Dosyalar: `src-tauri/src/update.rs` (`update_check`, `update_install`), `src/components/settings/Update.tsx`, TR/EN metinler.
- Ek crate yok: HTTP için Windows'un yerleşik `curl.exe` aracı. İndirme adresi yalnız `https://github.com/TeknoLab45/TeknoTerm/releases/download/...-setup.exe` olabilir.
- Bilinen kısıtlar: depo private olursa anonim sorgu 404 verir (`TEKNOTERM_GITHUB_TOKEN` yalnız sürüm sorgusu içindir, indirme için depo public olmalı). Kurulum paketi imzasız (SmartScreen). İndirme ilerleme çubuğu yok. Rust tarafı bu makinede derlenmedi (cargo yok); CI `cargo check` doğrular. Sürüm 0.5.0 → 0.5.1. Depo artık public, anonim sorgu çalışır.

## 2026-12-12 — TEK-789 (ana: TEK-782) — Coder — v0.5.0 (ayarlar sayfası)
- Sürüm 0.4.0 → 0.5.0 (`package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`).
- Bu sürümde: Ayarlar sayfası (TEK-784), Türkçe/İngilizce arayüz (TEK-785), şifreli dışa/içe aktarma ve yedekleme (TEK-786). Ayrıntı aşağıdaki girdilerde.

## 2026-12-12 — TEK-786 (ana: TEK-782) — BatuPC — Ayarlar, aşama 3: dışa/içe aktarma ve şifreli yedek
- Ayarlar > **Yedekleme**: `.teknoterm.json` dışa/içe aktarma. Dışa aktarma: Ayarlar (+tema) her zaman; Snippetler, Sunucular, Bilinen sunucu anahtarları isteğe bağlı; "Parolaları ve anahtarları dahil et" yalnız Sunucular seçiliyse etkin, **zorunlu** dışa aktarma parolası (iki kez, en az 8 karakter, kurtarma yok uyarısı) ve ayrıca "Özel anahtar dosyalarını da ekle".
- Gizli bilgiler (keyring parolaları, anahtar dosyaları) yalnız Rust'ta işlenir (`src-tauri/src/backup.rs`): Argon2id (64 MiB, 3 tur) ile türetilen anahtarla AES-256-GCM; rastgele tuz ve nonce; AAD sürüme bağlı. Düz metin gizli bilgi JS'e dönmez. Yeni komutlar: `backup_export`, `backup_read` (gizli bölümü döndürmez, yalnız sayı), `backup_check_passphrase`, `backup_import_secrets`, `known_hosts_import`. Yeni crate'ler: `argon2`, `aes-gcm`, `zeroize`.
- İçe aktarma: dosya seç, önizleme (bölümler ve sayılar, geçersiz kayıt sayısı), bölüm başına onay, **Birleştir** (varsayılan; aynı `id`, yoksa ad+host+kullanıcı eşleşirse güncelle, yeniler eklenir) / **Değiştir** (kırmızı onay ister). Parola önce doğrulanır; yanlışsa hiçbir şey yazılmaz. Sürümü daha yeni olan yedek reddedilir. Gelen sunucu/snippet alanları doğrulanır (`src/lib/backup.ts`), geçersizler atlanır. Ayarlar anında uygulanır (dil dahil).
- Testler: `cargo test` 10 test (şifrele/çöz, yanlış parola, kurcalanmış veri, parametre sınırı, düz metin yokluğu, sürüm denetimi). Ayrıntı: `docs/MIMARI.md` "Yedekleme".

## 2026-12-12 — TEK-785 (ana: TEK-782) — BatuPC — Ayarlar, aşama 2: Türkçe / İngilizce
- Kütüphanesiz i18n: `src/lib/i18n.ts` (`t`, `useT`, `tj`, `locale`) ve `src/lib/i18n/*.ts` sözlük parçaları (her girdi `[Türkçe, English]` çifti; anahtarlar derlemede denetlenir). Genel > Dil seçimi arayüzü yeniden başlatmadan değiştirir; `<html lang>` de güncellenir.
- Tüm bileşenlerdeki görünen metinler taşındı: üst çubuk, kenar çubuğu, sekmeler ve menüler, komut paleti, diyaloglar ve toast'lar, sunucu formu, oturum başlığı/sunucu bilgi kartı, terminal menüsü, SFTP (menüler, istemler, editör, izinler), Snippetler, Dashboard, Ayarlar (tüm bölümler, önizleme metni).
- Rust hata mesajları ve kurulum Türkçe kalır (bilinen kısıt). `docs/MIMARI.md` "Dil (i18n)" bölümü ve metin ekleme kuralı eklendi.

## 2026-12-12 — TEK-787 — WinVMAgent — v0.4.0 (terminal teması)
- Terminal başlığında, Temizle butonunun yanında bağımsız açık/koyu düğmesi: terminal alanı (xterm renkleri, zemin, bağlanıyor/hata katmanı) uygulama temasından ayrı seçilir; seçim `teknoterm.termTheme` anahtarıyla saklanır. Düğmeye sağ tık "Uygulama temasını izle" ile seçimi sıfırlar (seçim yokken uygulama temasını izler). Yeni dosya `src/lib/termTheme.ts`. Sürüm 0.4.0.

## 2026-12-12 — TEK-784 (ana: TEK-782) — BatuPC — Ayarlar sayfası, aşama 1
- Üst çubukta Dashboard yanında dişli **Ayarlar** düğmesi, `Ctrl+,` ve komut paleti girişi; Snippetler gibi tek örnekli sekme (sabitle/kapat/sürükle), solda alt kenar çubuğu. Bölümler: Genel, Görünüm, Terminal (canlı uygulama + gerçek xterm önizleme), Bağlantı, Dosyalar, Güvenlik, Hakkında; her bölümde "Varsayılana döndür", değişiklikler anında uygulanır ve kaydedilir.
- `src/lib/settings.ts`: doğrulamalı tek `localStorage` kaydı (`teknoterm.settings`), eski anahtarların göçü. Veri yenileme süresi (1/2/3/4/5/10 sn) oturum başlığı telemetrisi ile Dashboard için tek değer oldu (eskiden 5 sn / 3 sn).
- Terminal: yazı tipi/boyutu, satır yüksekliği, harf aralığı, imleç, geri kaydırma, 3 ek renk şeması (Dracula, Nord, Solarized), seçince kopyala, sağ tık yapıştır, görsel zil. Genel: açılış sayfası, kapatırken sor. Görünüm: arayüz ölçeği (WebView zoom), animasyon azaltma, kenar çubuğu. Dosyalar: gizli dosyalar, silme onayı. Bağlantı: yeni sunucu varsayılanları, çok satırlı komut onayı.
- Güvenlik: bilinen sunucu anahtarlarını listele/sil (yeni Rust komutları `known_hosts_list`, `known_hosts_delete`), kayıtlı parolaları temizle. Hakkında: sürüm, veri klasörünü aç (`open_data_dir`), kısayollar.
- Dil seçici yalnız kaydeder (çeviri aşama 2). Ayrıntı: `docs/PLAN_AYARLAR.md`, `docs/MIMARI.md` "Ayarlar".

## 2026-12-12 — TEK-781 — BatuPC — docs tamamlama (kod değişikliği yok)
- TEK-778 konuşmasının tamamı okunup docs ile karşılaştırıldı. Yeni: `PROJE_OZETI.md` (teknoloji kararı ve gerekçe, kullanıcı kararları, zaman çizelgesi, bulgular: parola girişi, Vite EBUSY, derleme süresi, Windows Terminal sorusu), `OZELLIKLER.md` (v0.3.1 özellik listesi, yapılmayanlar, elle doğrulanmayanlar), `GELISTIRME_VE_SURUM.md` (dev/build/test, release, kurulum paketi, açık kararlar).
- `MIMARI.md`: eksik Rust komutları (`ssh_run`, `ssh_test`, `monitor_*`, `open_url`), önemli arayüz dosyaları, sunucu bilgi kartı, ek kısıtlar. `README.md` indeksi güncellendi (yinelenen satır kaldırıldı). v0.2.0 girişine ikon kütüphanesi notu eklendi.

## 2026-12-12 — TEK-778 — BatuPC — v0.3.1 (kurulum)
- Kurulum yalnız NSIS: yönetici izni yok (`currentUser`), Türkçe, uygulama tasarımına uygun yan/başlık görselleri (`src-tauri/installer/`), yayıncı TeknoLAB. MSI kaldırıldı; release açıklaması güncellendi. Sürüm 0.3.1. Ayrıntı: `docs/PLAN_KURULUM.md`, README "Kurulum".

## 2026-12-12 — TEK-778 — BatuPC — v0.3.0
- Sürüm 0.3.0: Dashboard (canlı kaynak izleme, kartlar/liste/kompakt), Snippetler sayfası (bash editörü, toplu çalıştırma, hızlı çubuk iki tık onayı), açık/koyu/sistem teması, Tabler ikonları, sunucu formu ve ortak form denetimleri, `ssh_test`, terminalde tıklanabilir bağlantılar, sekme sürükle-sabitle, kenar çubuğu gizle/göster, dar pencerede iki satırlı oturum başlığı. Ayrıntılar aşağıdaki girişlerde.

## 2026-12-12 — TEK-778 — KimiK3HomePi — oturum başlığı responsive önizlemesi (dal `agent/tek-778-kimi-header-responsive`)
- Geniş görünümde sunucu rozetleri kendi sütununda satır kırabilir; kaynaklar ve görünüm denetimleri tek satırda kalır. Başlık 760 px altına inince yerleşim tek sütun / iki satıra geçer: üstte rozetler, altta kaynaklar ve denetimler.
- Kaynak hücrelerinin flex ile büzülmesi engellendi; ikinci satır/sütun açıkça `flex-nowrap` yapıldı.
- Pencere minimum genişliği 1040 → 1100 px. Minimum yükseklik 620 px olarak korundu.
- `.multica/environments.toml` ile Vite hot-reload önizleme ortamı tanımlandı.

## 2026-12-12 — TEK-778 — GLMHomePi — oturum üst başlığında iki sütun (dal `agent/tek-778-header-2col`)
- `SessionView` üst başlığı sabit iki sütun: solda sunucu bilgileri (adres, OS, WAN/TS IP, uptime) ve pencere daralınca **kendi içinde** alt satıra kırılır; sağda kaynaklar (CPU/RAM/Disk/Ping) ve Yenile + Terminal/Dosyalar görünüm düğmeleri, **hiçbir zaman alt satıra inmez**, tek satırda kalır.

## 2026-12-12 — TEK-778 — BatuPC — sunucu formu ve ortak form denetimleri (dal `agent/tek-778-sunucu-formu`)
- `src/components/form/`: uygulamaya ait `Checkbox` (kısmi seçim destekli), `Switch`, `Segmented`, `Select`, `Combobox`, `Field`, `PasswordInput` (göster/gizle, Caps Lock uyarısı). Uygulamadaki tüm yerel onay kutusu, radyo, `<select>` ve `<datalist>` bunlarla değişti; açılır listeler portal ile gövdeye çizilir ve Esc yalnız en üstteki katmanı kapatır.
- Sunucu ekle/düzenle penceresi (`HostForm.tsx`) yeniden tasarlandı: Bağlantı / Kimlik doğrulama / Düzen bölümleri, adres ilk alanda odaklı, `user@host:port` yapıştırınca alanlara bölünür, Türkçe alan altı doğrulama (port 1–65535), anahtar dosyası gösterimi, "Parolayı sakla" anahtarı, grup combobox'ı, "Kaydet" ve "Kaydet ve bağlan".
- Gizli bilgi düzeltmesi: keyring kaydının türü (`secretKind`: parola / anahtar parolası) tutulur; kimlik doğrulama türü değişirse ya da "sakla" kapatılırsa eski kayıt silinir; düzenlemede "Kayıtlı" rozeti ve "Kaldır".
- Yeni Rust komutu `ssh_test`: bağlan + kimlik doğrula + kapat, hiçbir şey kaydetmez (ilk görülen sunucu anahtarı da yazılmaz). Formdaki "Bağlantıyı test et" kullanır.

## 2026-12-12 — TEK-778 — BatuPC — açık tema (dal `agent/tek-778-acik-tema`)
- Tema altyapısı `src/lib/theme.ts`: Koyu / Açık / Sistem; düğme tek tıkla Koyu↔Açık, sağ tık menüsünden ya da paletten Sistem. `index.html` içindeki satır içi betik temayı React'ten önce uygular (açılışta koyu yanıp sönme yok), `color-scheme` ve Tauri `setTheme` ayarlanır.
- Renk belirteçleri (`accent`, `accent-strong`, `danger`, `success`, `info`, `warn`, `term-bg`, `editor-bg`, `chart-*`, `overlay`, `shadow-pop`): metin renkleri açık temada beyaz zeminde en az 4.5:1 kontrastla ayrıldı; koyu tema değerleri değişmedi.
- Terminal: açık/koyu 16 renkli xterm şemaları (`src/lib/terminalThemes.ts`), tema değişince oturum kopmadan güncellenir. Bash editörü, dosya editörü, Dashboard grafikleri ve durum renkleri temaya bağlandı.

## 2026-12-12 — TEK-778 — Coder — v0.2.1
- Parola girişinde keyboard-interactive (PAM) yedeği; bağlantı aşamalarına göre ayrıntılı hata mesajları (kimlik doğrulama yanıtı, PTY, kanal).

## 2026-12-11 — TEK-778 — Coder — v0.2.0
- Ortak parçalar: düzeltilmiş `Modal` (dışarı sürükle-bırak kapatmaz, Esc yalnız üstteki modalı kapatır), uygulama stilinde `ConfirmDialog`/`PromptDialog`, kendi sağ tık menüsü (`ContextMenu`), tarayıcı sağ tık menüsü ve (üretimde) tarayıcı kısayolları kapalı, ikonlar `lucide-react` SVG (sonradan Tabler Icons'a geçildi).
- Sidebar: tıklama açık sekmeye geçer (çift tık bağlantısı kalktı), gerçek durum noktası (yeşil/amber/kırmızı/gri), seçili sunucu amber, grup adedi, bağlıyken ping ve CPU, sağ tık menüsü (Bağlan, Yeni sekmede aç, Yeniden bağlan, Düzenle, Kopyala, Sil+onay). Sekme sağ tık menüsü (yeniden bağlan, çoğalt, kapat, diğerlerini/sağdakileri/tümünü kapat) ve `+` ile arama kutulu sunucu listesi.
- Oturum: görünüm seçici (Terminal + Dosyalar / Terminal / Dosyalar, hatırlanır, Ctrl+B), tasarıma uygun telemetri şeridi (CPU ve RAM çubukları, 5 sn yenileme, sekme/sidebar tıklamasında ve ⟳ ile anında), terminal alt başlığı, bağlanıyor/hata katmanı ("bağlanılıyor" satırı terminalden çıktı), terminal sağ tık menüsü (kopyala, yapıştır, tümünü seç, temizle).
- SFTP: oturum bağlantı başına bir kez açılıp yeniden kullanılıyor (klasör değişimi hızlandı), yüklenirken karartmalı katman ve eski yanıt koruması, dosya/klasör/boş alan sağ tık menüleri, İzinler penceresi (`sftp_chmod`), yolu yazarak gitme (yol çubuğuna tık / Ctrl+L), yeni dosya, F2/Delete/Enter kısayolları, tasarıma uygun editör (salt okunur mod, Ctrl+S, kaydedilmemiş değişiklik uyarısı).
- Snippet: çok satırlı komut, düzenleme, çok satırlıda onay, terminal altında hızlı komut çubuğu.

## 2026-12-11 — TEK-778 — Coder
- İlk iskelet: Tauri 2 + React + Tailwind arayüzü (NexusTerm taslağından), gerçek SSH/SFTP arka ucu (russh), snippet, komut paleti, telemetri.
- GitHub Actions: `ci.yml` (build + cargo check), `release.yml` (tag ile Windows derleme ve Release asset).
