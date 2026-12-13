# Plan: sürüm rozeti + açılışta güncelleme denetimi, yerel terminal (TEK-802)

Hedef sürüm: **0.6.4 → 0.6.5** (PATCH, proje kuralı). Uygulayan: WinVMAgent. Merge ve `v0.6.5` tag'i kullanıcının
TEK-802 açıklamasındaki isteğiyle ("işi winvmagente ver merge tag çıkartsın") WinVMAgent tarafından yapılır.

## Görüş (kısa)
- **Sürüm rozeti:** Mantıklı ve ucuz. "beta" bilgi taşımıyor; sürüm yazınca hata bildirirken de işe yarar. Güncelleme
  denetimi zaten var (`update_check`), yalnız açılışta bir kez sessizce çağrılacak.
- **Yerel terminal:** Kullanıcının ikinci önerisi (listenin başında sabit satır, ekle/sil yok) daha basit ve daha iyi.
  Açılır menü ve "Yerel terminal ekle" kaydı gereksiz: kalıcı veri, yedek, silme, düzenleme işi doğurur. Önerilen:
  kenar çubuğunun en üstünde her zaman görünen, sunuculardan ayrı görünüşlü bir "Bu bilgisayar" satırı; çoklu sekme
  serbest. "Sunucu ekle" düğmesi olduğu gibi kalır.

## 1) Sürüm rozeti ve açılışta güncelleme denetimi

### Davranış
- `src/App.tsx:334` "beta" yerine `v0.6.5` (değer `getVersion()`'dan; sabit yazılmaz).
- Uygulama açılınca bir kez, arka planda `updateCheck()` çağrılır. Hata (çevrimdışı, GitHub limiti) **sessizce yutulur**;
  toast yok.
- Daha yeni sürüm varsa rozetin yanında küçük, kehribar renkli ikinci bir rozet: ok ikonu + `v0.6.6` (title:
  "Güncelleme var: v0.6.6"). Tıklayınca **Ayarlar sekmesi açılır ve Güncelleme bölümü seçili gelir**; o bölüm denetim
  sonucunu yeniden sormadan gösterir (sürüm notu + "İndir ve güncelle").
- Ayarlar > Güncelleme'ye bir anahtar: **"Açılışta güncellemeleri denetle"** (varsayılan açık). Kapalıysa açılışta
  istek atılmaz. Yeri: `Settings.general.checkUpdates: boolean` (sanitize eksik alanı varsayılana düşürdüğü için göç gerekmez).

### Mimari
- Yeni `src/lib/update.ts`: `newer()` buraya taşınır (`Update.tsx` içinden), küçük bir paylaşılan durum
  (`useSyncExternalStore`, `settings.ts` kalıbı): `{ current: string; info: UpdateInfo | null; checked: boolean }`,
  `checkOnce()` (aynı oturumda ikinci kez istek atmaz), `recheck()` (Güncelleme sayfasındaki "Denetle" düğmesi).
  Başlık rozeti ve `Update.tsx` aynı durumu okur; iki ayrı istek olmaz.
- Ayarlar bölüm seçimi: `SettingsPage` içindeki `sec` durumu dışarıdan açılabilir olmalı. En basit yol: `SettingsPage`
  `sec`/`onSec` prop'larını alır, durum `App.tsx`'te tutulur; `openSettings(section?)` yardımcı fonksiyonu.
- Rust tarafı değişmez.

### Bitti ölçütü
- Başlıkta "beta" yok, doğru sürüm yazıyor. İnternet yokken uygulama hatasız açılıyor, rozet yalnız sürümü gösteriyor.
- Sahte yeni sürümle (geliştirmede `tauri.conf.json` sürümünü geçici 0.6.0 yaparak ya da `newer` karşılaştırmasını
  deneyerek) güncelleme rozeti çıkıyor, tıklayınca Ayarlar > Güncelleme açılıyor ve notlar görünüyor.
- Anahtar kapalıyken açılışta istek atılmıyor.

## 2) Yerel terminal

### Davranış
- Kenar çubuğunda arama kutusunun altında, grupların **üstünde sabit** bir satır: monitör ikonu, ad "Yerel terminal",
  alt satır kabuk adı (ör. `PowerShell`). Sunucu satırlarından ayrı görünür (ince alt çizgiyle ayrılmış, IP/ping yok).
  Aramadan etkilenmez, sunucu listesi boşken de görünür. Ekle/sil/düzenle yok.
- Tıklama: açık yerel sekme varsa ona geçer, yoksa yeni açar (sunucu satırıyla aynı mantık). Sağ tık menüsü:
  "Bağlan / Sekmeye geç", "Yeni sekme". Sekme menüsündeki "Çoğalt" ve "Yeniden bağlan" yerel sekmede de çalışır
  (yeniden bağlan = kabuğu yeniden başlat).
- "+" sekme seçicisinin en üstünde ve komut paletinde (Ctrl+K) "Yerel terminal" girdisi; seçicide yerel girdi hiç
  devre dışı kalmaz (çoklu sekme).
- Yerel sekme görünümü: **yalnız terminal**. Sunucu başlığı (CPU/RAM/disk, IP), SFTP paneli, görünüm düğmeleri ve
  hızlı komut çubuğu gösterilmez. Sekmede durum noktası yerine/yanında monitör ikonu.
- Kabuk: Windows'ta `pwsh.exe` PATH'te varsa o, yoksa `powershell.exe`; ayrıca Ayarlar > Terminal'de
  **"Yerel kabuk": Otomatik / PowerShell / PowerShell 7 / Komut İstemi (cmd)** (varsayılan Otomatik). Çalışma klasörü
  kullanıcı klasörü (`%USERPROFILE%`). `TERM=xterm-256color`. Yönetici yetkisi istenmez.
- Komut paleti/hızlı komutlar: hedef sekme yerelse komut çalıştırma devre dışı (`canRun` false). Sunucu komutları
  Linux içindir; yerelde yanlışlıkla çalışmasın.
- Pencere kapatma uyarısı açık yerel sekmeleri de sayar (çalışan iş kaybolmasın).

### Mimari
- **Rust:** yeni `src-tauri/src/local.rs`, crate **`portable-pty`** (wezterm; Windows'ta ConPTY). Komutlar:
  - `local_open(shell: String, cols: u32, rows: u32) -> Result<String, String>`: `shell` yalnız
    `"auto" | "powershell" | "pwsh" | "cmd"` olabilir; arka uç bunu sabit exe adına çevirir. **Ön yüzden yol ya da
    argüman alınmaz** (komut enjeksiyonu yüzeyi yok). Döner: `sid` (uuid).
  - `local_write(sid, data)`, `local_resize(sid, cols, rows)`, `local_close(sid)`.
  - Durum: ayrı `LocalSessions(StdMutex<HashMap<String, LocalPty>>)` (`ssh::Sessions`'a karıştırılmaz).
    `LocalPty { writer: Mutex<Box<dyn Write + Send>>, master: Mutex<Box<dyn MasterPty + Send>>, child: Mutex<Box<dyn Child + Send + Sync>> }`.
  - Okuma: `portable-pty` okuyucusu bloklayıcıdır → `std::thread::spawn` içinde okuyup mevcut olay adlarıyla yayar:
    `ssh-data-{sid}` (base64) ve süreç bitince `ssh-close-{sid}`. Böylece `onSshData` / `onSshClose` aynen çalışır.
    (Olay adı genel değil ama değiştirmek kapsam dışı; `MIMARI.md`'ye not düşülür.)
  - `local_close`: çocuğu `kill()`, haritadan sil. Uygulama kapanırken tüm yerel çocuklar öldürülür
    (`RunEvent::Exit` ya da `on_window_event` ile `LocalSessions` boşaltılır) ki arkada `powershell.exe` kalmasın.
  - `lib.rs`: `.manage(local::LocalSessions::default())` ve 4 komut `generate_handler!`'a.
- **Ön yüz:**
  - `types.ts`: `Tab`'e `kind?: "local"` (yoksa SSH). Yerel sekmenin `host` alanı sabit bir sözde kayıt
    (`LOCAL_HOST`, `id: "__local__"`); bu kayıt **store'a yazılmaz**, yedeğe girmez, Dashboard'da görünmez.
    `connect()` yerel için `secretHas`/parola istemine gitmez.
  - `api.ts`: `localOpen/localWrite/localResize/localClose`.
  - `TerminalView.tsx`: bağlan/yaz/boyutlandır/kapat çağrıları sekme türüne göre seçilir (küçük bir `backend`
    nesnesi). Ctrl+C/V, tema, sağ tık menüsü ortak kalır. Host key hata ekranı yalnız SSH'de.
  - `SessionView.tsx`: `tab.kind === "local"` ise başlık, telemetri (`sshExec`), SFTP ve hızlı çubuk render
    edilmez/çalışmaz; yalnız `TerminalView`.
  - `App.tsx`: sabit satır, seçici/palet girdisi, `runSnippet`/`canRun` yerel için kapalı.
  - i18n (TR/EN): `local.name`, `local.newTab`, kabuk seçenekleri vb.
- `capabilities` değişmez (özel komutlar `generate_handler` ile izinli).

### Bitti ölçütü
- Satıra tıklayınca PowerShell açılıyor; komut çalışıyor, renkler/imleç doğru, pencere boyutu değişince satırlar
  düzgün kırılıyor (`ConPTY` resize). Konsol penceresi **yanıp sönmüyor**.
- Aynı anda 2+ yerel sekme açılabiliyor; birinde `exit` yazınca yalnız o sekme "kapandı" oluyor, "Yeniden bağlan"
  yeni kabuk açıyor.
- Sekme kapatılınca ve uygulama kapatılınca Görev Yöneticisi'nde artık `powershell.exe`/`conhost`/`OpenConsole`
  kalmıyor.
- Yerel sekmede SFTP/telemetri isteği atılmıyor, hata toast'ı çıkmıyor. Sunucu sekmeleri eskisi gibi çalışıyor.
- "Yerel kabuk" = cmd seçilince yeni sekme `cmd.exe` açıyor.

## Riskler / açık sorular
- **`portable-pty` derlemesi ve boyut:** yeni crate; release exe birkaç yüz KB büyüyebilir. CI `cargo check`
  Windows'ta doğrular. Sorun çıkarsa alternatif `windows` crate ile doğrudan ConPTY (daha çok kod) — önce
  `portable-pty` denenir.
- **Konsol penceresi:** GUI alt sistemli (`windows_subsystem = "windows"`) süreçten ConPTY ile açılan kabuk normalde
  pencere göstermez; yine de release derlemede elle doğrulanmalı (debug derlemede konsol zaten var).
- **Yetim süreçler:** kill yapılmazsa kapanışta arkada kabuk kalabilir; bitti ölçütünde ayrıca denetlenir.
- **Güvenlik:** Yerel kabuk kullanıcının kendi yetkisiyle çalışır, yeni yetki vermez. Saldırı yüzeyi: ön yüzün
  `local_open`'a keyfi exe yolu verememesi (sabit liste) — inceleme bunu kontrol eder.
- **Release geçmişi:** uzakta son tag `v0.6.1`; `main` 0.6.4'te ama v0.6.2–0.6.4 tag'lenmedi/yayımlanmadı.
  `v0.6.5` tag'i bunların hepsini kapsayan sürüm olur; kullanıcılar 0.6.1'den doğrudan 0.6.5'e güncellenir. Ayrıca
  geriye dönük tag atılmaz.
- **Rozet ve GitHub limiti:** anonim API saatte 60 istek/IP; açılışta 1 istek sorun değil.

## İş listesi
Tek dal, iki commit (özellik başına bir commit), tek sürüm artışı. Bölünmez: iki özellik aynı dosyalara
(`App.tsx`, i18n, sürüm dosyaları) dokunur, ayrı dallar çakışır.

| # | İş | Ajan | Sıra | Bitti ölçütü / doğrulama |
|---|----|------|------|--------------------------|
| 1 | Sürüm rozeti + açılış denetimi + `general.checkUpdates` + Ayarlar'ı Güncelleme bölümüyle açma | WinVMAgent | önce (küçük) | Yukarıdaki ölçüt; `npm run build` |
| 2 | Yerel terminal (`local.rs`, `portable-pty`, ön yüz, "Yerel kabuk" ayarı) | WinVMAgent | 1'den sonra, aynı dal | Yukarıdaki ölçüt; `npm run build`, `cargo check`, `tauri dev` ile elle deneme, release derlemede konsol penceresi denetimi |
| 3 | Sürüm 0.6.5 (4 dosya), `docs/DEGISIKLIKLER.md`, `docs/OZELLIKLER.md`, `docs/MIMARI.md` (yeni komutlar, olay adı notu), `docs/README.md` indeks | WinVMAgent | 2 ile aynı dal | Dosyalar güncel; dal push, uzak SHA raporda; issue `in_review` |
| 4 | Lead incelemesi | Lead | 3'ten sonra | ONAY ya da GERİ |
| 5 | `main`'e merge, `v0.6.5` tag'i ve push; release iş akışı tetiklenir | WinVMAgent | ONAY'dan sonra (ayrı alt issue, 2. aşama) | `main` ve tag uzakta; release workflow başladı (sonucunu beklemek gerekmez, linki yazılır) |

Multica'da: aşama 1 = uygulama alt issue'su (İnceleme: var), aşama 2 = merge + tag alt issue'su; aşama 1 `done`
olunca aşama 2 kendiliğinden başlar.
