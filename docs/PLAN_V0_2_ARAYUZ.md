# TeknoTerm v0.2 planı: kullanıcı geri bildirimi ve tasarım uyumu

Issue: TEK-778 · Hazırlayan: Lead · Tarih: 2026-12-11 · Taban: `main` `2614653` (v0.1.0)

## Amaç ve kapsam
Kullanıcının v0.1.0'ı denedikten sonra yazdığı 14 madde ve Gemini tasarımıyla (`design/nexusterm-referans.html`)
mevcut arayüz arasındaki farklar kapatılacak. Sonunda `main`'e merge edilip `v0.2.0` tag'i atılacak.

Kapsam dışı: tunnel, aktarım ilerleme çubuğu, özyinelemeli klasör silme, Tailscale rozeti, sürükle-bırak ile sekme sıralama.

## 1. Tasarım (HTML) ve mevcut uygulama kıyası

| Alan | Tasarım (referans HTML) | Mevcut (v0.1.0) | Yapılacak |
|---|---|---|---|
| Görünüm modu | Telemetri şeridinin sağında 3'lü seçici: **Split (SSH + SFTP) / Terminal / SFTP Dosyalar** | Yok, terminal ve SFTP hep yan yana | Seçici eklenecek (C1) |
| Sidebar satırı | Seçili sunucuda amber kenarlık ve amber ad, ping rozeti, CPU %, grup başlığında adet | Seçili durumu yok, adet yok, ✎/✕ butonları var | Seçili durum, adet, bağlıysa ping/CPU; butonlar kalkacak (B1–B3) |
| Sidebar tıklama | Tek tık: sekme açıksa ona geçer, değilse açar | Tek tık **her seferinde yeni sekme**, çift tık da bağlanıyor (çift tıkta 2-3 sekme açılıyor: hata) | B1 |
| Durum noktası | Gerçek durum rengi | Sekme açıksa yeşil (bağlantı hatada bile) | B2 |
| Sekme `+` | Palet | Palet (Ctrl+K ile aynı) | Sunucu listesi açılır menüsü (B4) |
| Telemetri şeridi | Kimlik hapı (`● user@ip :port`), OS çipi, uptime, **CPU ve RAM çubukları**, disk | Düz metin; CPU yok, çubuk yok | Tasarıma göre yeniden (C2) |
| Terminal alt başlığı | `SSH • user@host:port | UTF-8 • xterm-256color` + **Temizle** | Yok | C3 |
| Hızlı komut çubuğu | Terminal altında "Hızlı:" hapları | Yok | Snippet'lerden üretilecek (E2) |
| SFTP ikonları | SVG klasör/dosya ikonları | Emoji 📁 📄, metin ikonlar ✎ ⬇ Aa ✕ | SVG ikonlar (A4) |
| SFTP satır tıklama | Tek tık klasöre girer | Çift tık | Tek tık seçer, çift tık açar; sağ tık menü (D2) |
| Editör modalı | Başlıkta dosya adı + yol ayrı, "Kaydet & Sunucuya Gönder" | Yalnız yol | Başlık tasarıma göre (D5) |
| Palet | Bağlan + komut + **görünüm değiştir** | Bağlan + snippet | Görünüm komutları eklenecek (C1) |
| Onay/girdi | Uygulama stili modallar | `window.confirm` / `window.prompt` (WebView2 gri kutusu) | Kendi diyaloglarımız (A2) |
| Başlıktaki Tailscale rozeti, "SSH Key Vault" alt bilgisi | Var (sahte veri) | Yok | Kapsam dışı (gerçek verisi yok) |

## 2. Kullanıcı maddeleri ve çözüm

| # | Kullanıcı isteği | Kök neden / çözüm | İş |
|---|---|---|---|
| 1 | Sunucuya tıklayınca açık sekme gelsin, sağ tık "yeni sekmede aç" | `App.tsx` satır tıklaması her seferinde `connect()` → yeni sekme; ayrıca `onDoubleClick` de bağlanıyor | B1, B3 |
| 2 | Snippet tek satır değil textarea | `SnippetsModal` komut alanı `<input>` | E1 |
| 3 | Input'ta basılı tutup dışarı sürükleyip bırakınca modal kapanıyor | `Modal`/`Palette` arka planı `onClick` + `target===currentTarget`; mousedown input'ta, mouseup arka planda olunca click ortak ata olan arka planda tetikleniyor | A1 |
| 4 | Sekme `+` sunucuları listelesin, Ctrl+K ile aynı olmasın | `+` şu an paleti açıyor | B4 |
| 5 | Yük/RAM/disk oto yenileniyor mu; sidebar tıklamada yenilensin | Yalnız aktif sekmede 15 sn'de bir; aktif sekmeye tekrar tıklayınca yenilenmiyor | C2 |
| 6 | Sidebar'da edit/sil kalksın, sağ tık güzel menü, silmede onay | — | B3 (+A2, A3) |
| 7 | WebView varsayılan sağ tık menüsü (yenile, farklı kaydet, yazdır) kapansın; dosyalarda sağ tık menü (görüntüle, düzenle, adlandır, izinler...), silmede onay | Tarayıcı menüsü engellenmemiş | A3, D2, D3 |
| 8 | Dosya yolu yazılarak gidilebilsin | Breadcrumb yalnız tıklanabilir | D4 |
| 9 | Yeni klasör input'u tasarıma uymuyor | `window.prompt` kullanılıyor | A2 |
| 10 | Klasör değiştirirken gecikme; hızlandır, dosya alanında karartmalı loading | `sftp.rs` her işlemde **yeni SFTP alt kanalı açıyor** (kanal aç + subsystem + SFTP init + canonicalize + kapat ≈ 4-5 tur gecikme) | D1 |
| 11 | Bağlandıktan sonra da terminalin en üstünde "bağlanılıyor" yazıyor | `TerminalView` bu satırı xterm'e `writeln` ile yazıyor, silinmiyor | C3 |
| 12 | Sidebar yeşil nokta, bağlanılamasa bile yeşil | Renk `tabs.some(host)` ile belirleniyor, durum bakılmıyor | B2 |
| 13 | Canlı değilse sidebar/tab tıklamada yenilensin | Madde 5 ile aynı | C2 |
| 14 | HTML'deki görünüm seçici yok; terminal+dosya / terminal / dosya | Bkz. kıyas tablosu | C1 |

## 3. Mimari kararlar ve nedenleri
- **Ortak bileşenler önce** (`ContextMenu`, `ConfirmDialog`, `PromptDialog`, düzeltilmiş `Modal`): madde 3, 6, 7, 9 aynı parçaları kullanır; tek yerde çözülür.
- **SFTP oturumu önbelleği (Rust):** `ssh::Session`'a `sftp: tokio::sync::Mutex<Option<Arc<SftpSession>>>` eklenir. `sftp.rs`'deki `open()` önbellekteki oturumu döndürür, yoksa açıp saklar; işlemler `sftp.close()` çağırmaz. İşlem kanal kapandı türünde hata verirse önbellek boşaltılır ve **bir kez** yeniden denenir. `ssh_disconnect`'te oturum düşer. Beklenen etki: klasör değişimi 1 tur gecikmeye iner.
- **Görünüm modu global** (tasarımdaki gibi), `localStorage`'da saklanır (`teknoterm.layout`). Sekme başına değil: basit ve tasarımla aynı.
- **Telemetri:** canlı akış yerine yoklama yeterli. Aktif sekmede 5 sn'de bir + sekme/sidebar tıklamasında anında. CPU yüzdesi `/proc/stat` ilk satırının iki örnek arası farkından hesaplanır (ilk örnekte "–").
- **Varsayılan menü engeli JS ile:** `window`'da `contextmenu` → `preventDefault()`; yalnız `input`/`textarea` hariç (kes/kopyala/yapıştır kalsın). Dikkat: xterm.js içinde gizli bir `textarea` var; `.xterm` içindeki olay istisna sayılmaz, terminal kendi menüsünü açar. Ek olarak F5, Ctrl+R, Ctrl+P, Ctrl+S, Ctrl+Shift+I gibi tarayıcı kısayolları üretimde engellenir (terminal odaktayken Ctrl tuşları xterm'e gitmeye devam etmeli: engel yalnız `keydown` capture'da bu kısayollarda `preventDefault`, olayı durdurmadan).
- **İkonlar:** `lucide-react` (tree-shake edilir, birkaç KB). Alternatif el yazımı SVG; Coder seçebilir, ama emoji/Unicode ikon kalmasın.
- **Pano:** terminal kopyala/yapıştır için `@tauri-apps/plugin-clipboard-manager` (WebView2'de `navigator.clipboard.readText` izin sorunu riskini önler). Capability'ye `clipboard-manager:allow-read-text` ve `allow-write-text` eklenir.

## 4. İş listesi (tek dal, tek Coder; sıra önemli)

Dal: `agent/tek-778-v0.2` (`main`'den). Her paket ayrı commit olabilir.

### A. Ortak altyapı (önce)
- **A1 Modal dışına sürükle-bırak düzeltmesi.** `Modal`, `Palette`, SFTP editör modalı, yeni diyaloglar: arka plan `onMouseDown`'da `downOnBackdrop = e.target === e.currentTarget` tutulur; kapatma yalnız `onClick`'te hem down hem click arka plandaysa. Esc ile kapanma tüm modallarda.
  Bitti: input'ta basılı tutup dışarı bırakınca modal açık kalıyor; arka plana normal tıklama kapatıyor.
- **A2 `ConfirmDialog` ve `PromptDialog`** (Modal tabanlı, tasarım renkleri, otomatik odak, Enter/Esc). Silmede kırmızı "Sil" butonu ve öğe adı. Kodda `confirm(`/`prompt(` kalmaz.
  Bitti: `grep -rn "confirm(\|prompt(" src` boş (bileşen adları hariç).
- **A3 `ContextMenu` bileşeni + global engel.** Fare konumunda açılır, pencere kenarına taşarsa içeri kaydırılır, dışarı tık/Esc/scroll/blur ile kapanır, klavye ↑↓ Enter; öğe: ikon, etiket, kısayol ipucu, ayırıcı, `danger` stili, `disabled`. Global `contextmenu` engeli ve tarayıcı kısayol engeli (bkz. bölüm 3).
  Bitti: uygulamanın boş bir yerinde sağ tık hiçbir menü açmıyor; input'ta yerel kes/kopyala/yapıştır çalışıyor.
- **A4 İkonlar:** emoji/Unicode ikonlar SVG ile değişir (sidebar, sekme, SFTP, başlık).

### B. Sidebar ve sekmeler
- **B1 Tıklama davranışı.** Sol tık: o sunucunun açık sekmesi varsa en son aktif olana geç (ve telemetriyi yenile), yoksa yeni sekme. `onDoubleClick` kaldırılır. Sunucunun birden çok sekmesi olabilir; "son aktif" için sekmeye `lastActiveAt` tutulur.
  Bitti: tek/çift tık hiçbir zaman fazladan sekme açmıyor.
- **B2 Gerçek durum noktası.** Sunucunun sekmelerinden en iyi durum: `online` yeşil, `connecting` amber (yanıp sönen `status-pulse`), `error` kırmızı, sekme yok veya `closed` gri. Aynı kural sekme noktasında zaten var; ortak `statusColor()` yardımcısına alınır.
  Bitti: erişilemeyen IP'ye bağlanınca nokta kırmızı, sekme kapanınca gri.
- **B3 Sağ tık menüsü (sunucu).** Bağlan / sekmeye geç · Yeni sekmede aç · Yeniden bağlan (sekme varsa) · Düzenle · `user@host` kopyala · ayırıcı · Sil (kırmızı, `ConfirmDialog`: "<ad> sunucusu ve kayıtlı parolası silinecek"). ✎/✕ butonları kaldırılır. Silinen sunucunun açık sekmeleri kapatılır.
- **B4 Sekme `+` açılır listesi.** `+` altında küçük popover: üstte arama kutusu, gruplu sunucu listesi (durum noktası, ad, `user@host`), alt satırda "+ Yeni sunucu ekle". Tıklama **her zaman yeni sekme** açar (bilinçli yeni oturum). Ctrl+K paleti aynen kalır.
- **B5 Tasarım uyumu (sidebar):** seçili (aktif sekmenin) sunucu amber kenarlık + amber ad; grup başlığında adet; bağlı sunucuda son telemetriden ping rozeti ve CPU %. Bunun için telemetri sonucu `App` seviyesine (`statsByTab`) taşınır.
- **B6 Sekme sağ tık (öneri, küçük):** Kapat · Diğerlerini kapat · Yeniden bağlan · Çoğalt (aynı sunucuya yeni sekme).

### C. Oturum görünümü
- **C1 Görünüm seçici.** Telemetri şeridinin sağında 3'lü segment: "Terminal + Dosyalar", "Terminal", "Dosyalar". `SessionView`'da terminal ve SFTP bölümleri moda göre gizlenir (DOM'da kalır; terminal ve SFTP durumu kaybolmaz). Terminal görünür olunca `fit()` çağrılır (mevcut ResizeObserver `offsetParent` kontrolü korunur). SFTP ilk kez görünür olduğunda yükler. Palette "Görünüm: ..." komutları; kısayol önerisi Ctrl+B (dosya panelini aç/kapat).
  Bitti: üç mod arasında geçişte terminal içeriği ve SFTP klasörü korunuyor, terminal doğru boyuta oturuyor; seçim yeniden açılışta hatırlanıyor.
- **C2 Telemetri şeridi ve yenileme.** Tasarımdaki yerleşim: kimlik hapı, OS çipi, uptime; CPU ve RAM için ince çubuk (eşik üstünde amber), disk, ping. Komuta `/proc/stat` ilk satırı eklenir, CPU% iki örnek farkından. Aralık 5 sn (yalnız aktif ve `online` sekme). `App` her sekme/sidebar tıklamasında o sekmenin `refreshKey`'ini artırır, `SessionView` efektine bağımlılık olur → anında yenileme. Şeritte küçük ⟳ butonu. Yenileme sırasında değerler kaybolmaz (eski değer + küçük spinner).
  Bitti: aktif sekmeye tıklamak değerleri hemen günceller; CPU değeri görünüyor.
- **C3 Terminal.** "bağlanılıyor..." satırı xterm'e yazılmaz; bunun yerine terminal alanı üstünde ortalanmış bir katman (spinner + `user@host:port bağlanılıyor`) `online` olunca kalkar. Hata olursa katman hata metni + "Yeniden bağlan" butonu gösterir. Terminal alt başlığı (tasarımdaki gibi): durum noktası, `SSH • user@host:port`, `UTF-8 • xterm-256color`, sağda "Temizle". Terminal sağ tık menüsü: Kopyala (seçim varsa) · Yapıştır · Tümünü seç · Temizle.
  Bitti: bağlantı sonrası terminalin ilk satırı sunucunun MOTD/prompt'u; sağ tık yapıştır çalışıyor.

### D. SFTP dosya yöneticisi
- **D1 Hız ve yükleme göstergesi.** Bölüm 3'teki SFTP önbelleği. Ön yüzde: istek sırası sayacı (eski yanıt yeni klasörün üstüne yazmaz); liste alanının üstünde yarı saydam koyu katman + spinner (`busy` iken), eski liste altta görünür kalır. Mümkünse `sftp_list`'te `canonicalize` yalnız göreli yol/`~`/`..` geldiğinde çağrılır.
  Bitti: aynı sunucuda klasör değişimi gözle görülür hızlı; yüklenirken katman görünüyor. Raporda önce/sonra kabaca süre (ör. `console.time` ile, kullanıcının sunucusunda değil, test ettiğin sunucuda) yazılır.
- **D2 Dosya sağ tık menüsü.** Dosya: Görüntüle (salt okunur editör) · Düzenle · İndir · Yeniden adlandır · İzinler... · Yolu kopyala · ayırıcı · Sil. Klasör: Aç · Yeniden adlandır · İzinler... · Yolu kopyala · Sil. Boş alan: Yeni klasör · Yeni dosya · Yükle · Yenile. Satırdaki hover butonları kalabilir (tasarımda var) ama ikonlu. Tek tık satırı seçer (vurgulu), çift tık açar/düzenler, Enter açar, Delete siler (onaylı), F2 adlandırır.
- **D3 İzinler diyaloğu.** 3×3 onay kutusu (sahip/grup/diğer × oku/yaz/çalıştır) + sekizlik alan (ör. `644`), iki yönlü senkron. Yeni Rust komutu `sftp_chmod(sid, path, mode: u32)` (`russh-sftp` `set_metadata` ile yalnız `permissions`); `mode` 0o7777 ile sınırlanır. Yeni dosya için `sftp_write_text` boş içerikle kullanılabilir (yoksa `.bak` adımı atlanır, mevcut kod bunu zaten yapıyor; dosya varsa üzerine yazmamak için önce `sftp_list`'te ad kontrolü).
  Sil onayı: `ConfirmDialog`; dolu klasörde sunucu hatası anlaşılır Türkçe metne çevrilir ("Klasör boş değil"). Özyinelemeli silme kapsam dışı.
- **D4 Yolu yazarak gitme.** Breadcrumb alanına tıklayınca (veya Ctrl+L) input'a dönüşür, mevcut yol seçili; Enter → `load(yol)`, Esc → iptal; hata olursa eski klasörde kalınır ve toast. `~` desteklenir (canonicalize).
- **D5 Editör modalı tasarımı.** Başlıkta dosya adı ve gri yol ayrı, sağda ✕; salt okunur modda Kaydet yerine "Düzenle"ye geçiş butonu; Ctrl+S kaydeder; kaydedilmemiş değişiklikte kapatırken onay. A1 kuralı burada da.

### E. Snippet'ler
- **E1 Çok satırlı komut.** Ekleme formunda komut `textarea` (mono, 4-6 satır, yeniden boyutlanabilir); listede komut `whitespace-pre-wrap` ve en fazla 3 satır; snippet düzenleme (şu an yok) eklenir. Çalıştırma: satır sonları `\r`'ye çevrilir, sona `\r` eklenir (her satır sırayla çalışır). Çok satırlıysa çalıştırmadan önce kısa önizleme/onay (yanlışlıkla çok satır göndermeyi önler).
- **E2 Hızlı komut çubuğu.** Terminal altında tasarımdaki "Hızlı:" çubuğu; snippet'lerden üretilir (ilk ~8, ya da snippet'e `pinned` bayrağı). Tıklama aktif oturumda çalıştırır. Snippet yoksa çubuk gizli.

### F. Sürüm, dokümantasyon, yayın
- **F1** Sürüm `0.2.0`: `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` (ve `Cargo.lock` güncellenir).
- **F2** `docs/DEGISIKLIKLER.md` (en üste v0.2.0 maddeleri), `docs/MIMARI.md` (SFTP önbelleği, telemetri, yeni komut `sftp_chmod`, görünüm modu), `docs/README.md` indeksine bu plan.
- **F3** Doğrulama: `npm run build` yerelde; Rust için CI (`cargo check`, windows-latest). CI yeşil olunca `main`'e merge (`--no-ff`), `v0.2.0` annotated tag, push. Release workflow'u tag ile çalışır; sonucunu bekleme zorunlu değil, linki rapora yaz.

## 5. Doğrulama
- Otomatik: `npm run build` (tsc + vite) ve CI `cargo check`. Tam e2e yok.
- Coder'ın elle kontrol listesi (mümkün olan kısmı; Windows yoksa kullanıcıya bırakılır, raporda hangisinin denendiği yazılır):
  1. Sidebar tek/çift tık: fazladan sekme yok, açık sekmeye geçiyor. Sağ tık menü, sil onayı.
  2. Hatalı IP: nokta kırmızı. Bağlı: yeşil. Kapatınca gri.
  3. Modal input'unda sürükleyip dışarı bırak: modal açık.
  4. `+` popover'ı sunucu listesi; Ctrl+K palet.
  5. Görünüm modları ve hatırlanması; terminal boyutu.
  6. Telemetri CPU/RAM çubukları; sekmeye tıklayınca yenileme.
  7. Boş alanda sağ tık: menü yok. Dosya sağ tık menüsü; izinler 644/755; yeni klasör/dosya; yol yazarak git; silmede onay.
  8. Terminalde "bağlanılıyor" satırı yok; sağ tık kopyala/yapıştır.
  9. Çok satırlı snippet çalışıyor; hızlı komut çubuğu.

## 6. Riskler ve açık noktalar
- `russh-sftp` 2.1'de `set_metadata`/`FileAttributes` imzası sürüme göre değişebilir; derleme CI'da doğrulanır (yerelde cargo yok).
- Önbelleklenmiş SFTP oturumuna aynı anda iki istek (liste + indirme) gelirse: `SftpSession` eşzamanlı istekleri destekler, `Arc` ile paylaşılır; büyük indirme sırasında liste yavaşlayabilir, kabul edilebilir.
- Tarayıcı kısayollarını engellerken terminalde Ctrl+R (bash geri arama) gibi tuşlar xterm'e ulaşmalı: engel `preventDefault` yapar ama olayı durdurmaz; xterm odaktayken Ctrl+R/Ctrl+P'yi kendi işler. Coder bunu elle kontrol etmeli.
- Görünüm modu global seçildi; kullanıcı sekme başına isterse sonraki sürüm.

## 7. Kullanıcı kararı gerekmiyor
Tüm maddeler kullanıcının yazdığı isteklerden türedi. Kullanıcı merge ve tag iznini verdi ("coder işini bitirince maine merge ve tag çıkarsın").
