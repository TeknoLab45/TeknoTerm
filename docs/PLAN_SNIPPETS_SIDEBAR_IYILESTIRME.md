# Plan: Snippets iyileştirmeleri, kenar çubuğunda sürükle-bırak ve animasyon (TEK-813)

Hedef sürüm: **0.6.5 → 0.6.6** (PATCH). Uygulayan: WinVMAgent. Kullanıcı merge ve tag izni verdi ("merge tag izni
veriyorum"); `main`'e merge ve `v0.6.6` tag'i bu işin içinde yapılır. Rust tarafı değişmez, yalnız ön yüz.

## Kapsam (9 madde)

### 1) Çalıştırma onay ekranı (`src/components/SnippetsPage.tsx` `start`)
- Onay penceresinde script içeriği (`<pre>`) **kaldırılır**. Yerine:
  - başlık: "{n} sunucuda çalıştırılsın mı?" (mevcut `snip.runOn`),
  - script adı: kalın, ör. "Script: **disk-temizle**" (kaydedilmemiş taslakta `name` ya da `snip.unnamed`),
  - sunucu listesi: alt alta, her satır `ad` + soluk `user@host`; uzun listede `max-h-48 overflow-auto`.
- Yeni çeviri: `snip.confirmScript` ("Script: {name}" / "Script: {name}"), `snip.confirmHosts` ("Şu sunucularda
  çalıştırılacak:" / "Will run on these servers:").
- Onayın ne zaman çıktığı **değişmez** (çok satırlı script ya da 3'ten fazla sunucu). Bkz. "Açık soru".

### 2) Çalıştırınca sunucu seçimini temizle
- `start` içinde onaydan sonra, işler başlatılırken `setSelHosts([])`. `localStorage` (`teknoterm.runHosts`) mevcut
  effect ile `[]` olur; sonraki açılışta da liste boş gelir. Hedefler `targets` değişkeninde zaten tutulduğu için
  çalışan işler etkilenmez.
- Onay reddedilirse seçim korunur.

### 3) Çıktısız sonuç kartı
- Kartta `c.out` boşsa sol taraftaki aç/kapa (chevron) düğmesi **gösterilmez**; hizanın kaymaması için aynı genişlikte
  boş bir `span` (`w-[13px]`) konur.
- `c.out` boş ve durum `running` değilse, başlık satırında süre bilgisinin yanında küçük, soluk bir "çıktı yok"
  (`text-[10px] text-slate-500 italic`). `skipped` kartta ve `msg` dolu kartta da gösterilebilir; ayrı kutu/alan yok.
- Çalışırken çıktı gelirse chevron kendiliğinden belirir (koşul `c.out`'a bağlı olduğu için).
- Yeni çeviri: `snip.noOutput` ("çıktı yok" / "no output"). "Çıktıyı kopyala" düğmesi çıktı yoksa gizlenir.

### 4) Ad alanında Enter ile kaydet
- Ad `input`'una `onKeyDown`: `Enter` → `dirty` ise `save()`; `e.preventDefault()`.

### 5) Ctrl+S snippet sayfasının her yerinde
- `SnippetsPage` gizli sekmede de bağlı kaldığı için (`App.tsx` `hidden` sınıfı) yeni prop: `active: boolean`
  (`activeId === SNIPPETS_TAB`).
- `active` iken `window`'a `keydown` dinleyicisi: `Ctrl/Cmd+S` → `preventDefault()` ve `save()` (yalnız `dirty`).
  Güncel `save`'i okumak için `useRef` ile tutulur (dinleyici her render'da yeniden kurulmasın).
- Açık bir onay/istem penceresi varken kaydetmez: olay hedefi `[role=dialog]` içindeyse atla (`Dialogs.tsx`'teki
  pencere kökünde `role="dialog"` yoksa eklenir).
- `BashEditor`'a artık `onSave` geçilmez (çift kayıt olmasın); `BashEditor`'daki `onSave` prop'u isteğe bağlı kalır.
- `App.tsx`'teki üretim kısayol engeli (`Ctrl+S` `preventDefault`) olduğu gibi kalır; o yakalama aşamasında yalnız
  varsayılanı engeller, yayılımı durdurmaz.

### 6) Kenar çubuğunda sürükle-bırak (`src/App.tsx`)
**Veri modeli:** ek alan yok. Sıra = `store.hosts` dizisinin sırası; grup sırası = grubun dizide ilk görüldüğü sıra
(`groupHosts` zaten böyle çalışıyor). Sürükleme sonucu yeni bir `hosts` dizisi üretilir ve `persist()` ile kaydedilir.
Dashboard, sekme seçici ve Snippets sunucu seçicisi aynı diziyi okuduğu için sıra her yerde aynı olur. Yedek/dışa
aktarma da sırayı korur.

**Neden HTML5 drag-drop değil:** Tauri'de dosya bırakma (`onDragDropEvent`, `SftpPanel`) açık; WebView2'de bu ayar
HTML5 `dragstart/drop` olaylarını bozar. Bu yüzden sekme şeridindeki `startDrag` kalıbı (pointer olayları, 5px eşik,
`elementsFromPoint`, `suppressClick`) kullanılır.

**Davranış:**
- Sunucu satırı sürüklenir:
  - başka bir sunucunun üstüne: o sunucunun **önüne** (imleç satırın alt yarısındaysa arkasına) taşınır; hedef başka
    gruptaysa `host.group` hedef grubun adı olur,
  - bir grup başlığının üstüne: o grubun sonuna taşınır, grubu değişir.
- Grup başlığı sürüklenir: başka bir grup başlığının (ya da o grubun bir sunucusunun) üstüne bırakılınca grup, hedef
  grubun önüne/arkasına taşınır (gruptaki tüm sunucular blok halinde, kendi iç sıraları korunarak).
- Görsel: sürüklenen öğe `opacity-60`; hedefte 2px kehribar ekleme çizgisi (önce/sonra); gruba bırakmada grup başlığı
  vurgulu. İmleç `grabbing`.
- **Arama kutusu doluyken sürükleme kapalı** (filtreli görünümde konum belirsiz).
- Sürükleme bitince tıklama (bağlan) tetiklenmez (`suppressClick`).
- Liste kaydırılabilir alanında üst/alt kenara yaklaşınca otomatik kaydırma: isteğe bağlı, basit `scrollBy` yeterli.
- Bir grubun son sunucusu taşınınca grup listeden kendiliğinden kalkar (ayrı grup kaydı olmadığı için); kabul edilir.

**Uygulama önerisi:** saf yardımcılar `src/lib/hostOrder.ts` içinde:
- `moveHost(hosts, id, targetGroup, beforeId | null): Host[]`
- `moveGroup(hosts, group, beforeGroup | null): Host[]`
Bileşende yalnız hedef hesaplama ve önizleme durumu (`drag`, `dropAt`) olur. Önizleme sürüklenirken yerel durumda
tutulur, `persist` yalnız bırakınca bir kez çağrılır (her harekette dosyaya yazılmaz).

### 7) Kenar çubuğu aç/kapa animasyonu
- `aside` her zaman DOM'da kalır: `hidden` yerine genişlik geçişi:
  `transition-[width] duration-200 ease-out overflow-hidden` + `sidebarOpen ? "w-72 border-r" : "w-0 border-r-0"`.
- İçerik sabit genişlikte bir iç kapta (`w-72 shrink-0 flex flex-col h-full`) durur; daralırken metin kırılmaz.
- Kapalıyken klavye odağı içeri girmesin: `aside`'a `inert` (React 18'de `{...(!sidebarOpen ? { inert: "" } : {})}`
  şeklinde) ve `aria-hidden`.
- "Hareketi azalt" ayarı (`.reduce-motion`) mevcut genel kural ile geçişi zaten kapatır.
- Terminal `ResizeObserver` ile `fit()` ediyor; geçiş boyunca birkaç kez çağrılır, sorun beklenmez. Takılma görülürse
  `transitionend`'de tek `fit` yeterli (yalnız gerekirse).

### 8) Snippets "+ Yeni" butonu turuncu
- `SnippetsPage` sol üstteki ekle düğmesi `btn-s` yerine "Başlat" düğmesiyle aynı dolu kehribar stil:
  `px-2 py-0.5 rounded bg-amberwarm-500 hover:bg-amberwarm-400 text-[#090A0D] text-[11px] font-semibold`.
  Metin ("+ Yeni") değişmez.

### 9) Parola alanında çift "göster" ikonu (kullanıcı ek isteği)
- Sunucu ekle/düzenle penceresindeki parola alanında (`src/components/form/index.tsx` `PasswordInput`) bizim göz
  düğmesinin soluna WebView2'nin (Edge) kendi parola göster düğmesi de çıkıyor (`::-ms-reveal`). Alan `text`'e geçince
  kayboluyor, bu yüzden "tekrar tıklayınca gidiyor".
- Düzeltme `src/index.css`'te tek kural: `input::-ms-reveal, input::-ms-clear { display: none; }`. Bileşen değişmez.
- Bitti ölçütü: parola alanında yalnız bir göz ikonu; ayarlardaki ve diyaloglardaki tüm `PasswordInput`'larda aynı.

## Riskler / açık sorular
- **Açık soru (uygulamayı durdurmaz):** onay penceresi şu an yalnız çok satırlı script ya da 3'ten fazla sunucuda
  çıkıyor. Kullanıcı "her çalıştırmada sorsun" demek istediyse tek koşul kaldırılır. Varsayılan: koşul aynı kalır;
  raporda kullanıcıya sorulur.
- Sürükle-bırak `store.hosts` dosyasını yeniden yazar; hatalı bir taşıma sunucu kaybettirmemeli. Bitti ölçütü:
  taşımadan sonra sunucu sayısı ve id kümesi aynı (yardımcıda basit kontrol: uzunluk farklıysa eski diziyi döndür).
- Grup adı boş (`""`) olan eski kayıtlar: `groupHosts` boş adı da ayrı grup sayar; taşıma bunu bozmamalı.

## İş listesi (tek dal, tek ajan: WinVMAgent)
Sıra: 6'daki saf yardımcılar önce, sonra bileşenler. Paralel bölmeye gerek yok (iki dosya, tek kişi).

| # | İş | Bitti ölçütü | Doğrulama |
|---|----|--------------|-----------|
| 1 | Onay ekranı | Script içeriği yok; ad + sunucu listesi var | `tauri dev`, 4 sunucu seçip çalıştır |
| 2 | Seçimi temizle | Çalıştırınca menüde seçim 0; iptalde korunur | elle |
| 3 | Çıktısız kart | Çıktı yoksa chevron yok, "çıktı yok" yazısı var | `true` komutu ile |
| 4 | Enter | Ad alanında Enter kaydeder | elle |
| 5 | Ctrl+S | Ad alanında, editörde, sayfanın boş yerinde kaydeder; başka sekmede tetiklenmez; çift kayıt yok | elle |
| 6 | Sürükle-bırak | Sunucu sırası, grup sırası, grup değiştirme çalışır; yeniden açılışta korunur; aramada kapalı | elle + uygulamayı kapat/aç |
| 7 | Animasyon | Aç/kapa ~200ms kayarak; kapalıyken Tab ile içeri odak girmez; terminal doğru boyutlanır | elle |
| 8 | Buton rengi | "+ Yeni" dolu kehribar | göz ile, koyu ve açık tema |
| 9 | Çift göz ikonu | Parola alanında tek göz ikonu | `tauri dev`, sunucu ekle > Parola |
| 10 | Sürüm + docs | 0.6.6 (package.json, tauri.conf.json, Cargo.toml, Cargo.lock); `DEGISIKLIKLER.md`, `OZELLIKLER.md`, `README.md` | `npm run build` |

Commit önerisi: (a) snippets maddeleri 1–5, 8; (b) sürükle-bırak; (c) animasyon; (d) sürüm + docs.

## Doğrulama ve teslim
- `npm run build` geçmeli. Rust değişmediği için `cargo check` gerekmez (sürüm satırı dışında).
- `tauri dev` ile yukarıdaki elle denemeler; denenemeyen madde raporda açıkça yazılır.
- İnceleme: yok (yalnız arayüz). Build geçince `main`'e merge, `v0.6.6` tag'i, push; raporda dal, merge SHA'sı, tag.

## Ek tur: v0.6.8 (kullanıcı geri bildirimi, v0.6.7 sonrası)

### 10) Sürüklerken canlı, animasyonlu sıralama
Şu an sürüklenen satır yerinde kalıyor, yalnız hedefte ince bir çizgi çıkıyor; kullanıcı neyin nereye gideceğini
göremiyor. İstenen: sürüklerken diğer satırlar aşağı/yukarı kayarak yer açsın, sürüklenen satır aralarına girsin.
- **Canlı önizleme:** sürükleme sırasında yerel `preview: Host[] | null` durumu tutulur; her hedef değişiminde
  `moveHost`/`moveGroup` ile yeniden hesaplanır ve liste `preview ?? store.hosts`'tan çizilir. `persist` yine yalnız
  bırakınca, `Esc` ya da liste dışına bırakma önizlemeyi iptal eder (eski sıra geri gelir). Çizgi göstergesi kalkar.
- **Kayma animasyonu (FLIP, kütüphanesiz):** her satır ve grup kabı `ref` ile ölçülür; `useLayoutEffect`'te önceki
  `top` ile yeni `top` farkı `transform: translateY(fark)` olarak verilip bir sonraki karede `transition: transform
  150ms ease-out` ile 0'a bırakılır. Sürüklenen satır animasyona girmez.
- **Sürüklenen satır:** imleci takip eden yarı saydam bir kopya (`position: fixed`, `pointer-events: none`,
  gölge + kehribar çerçeve); listedeki yeri kesik çerçeveli boş yer tutucu olarak görünür.
- Hedef hesabı titremesin: satırın orta çizgisi geçilince yer değişir (mevcut alt/üst yarı mantığı), aynı hedefte
  tekrar hesap yapılmaz.
- `.reduce-motion` açıkken geçiş süresi zaten sıfırlanır; davranış aynı kalır.
- Aynı kalıp grup sürüklemede de kullanılır.

### 11) Sunucu düzenlenince açık sekmeler
**Sorun:** `Tab.host` sekme açılırken alınan bir kopya (`App.tsx` `openTab`). Sunucu düzenlenince `store.hosts`
güncelleniyor ama açık sekmeler eski kopyayı tutuyor; "Yeniden dene" ve "Yeniden bağlan" eski kullanıcı/parola/anahtar
ile bağlanıyor.

**Karar (önerilen davranış):**
- `saveHost` var olan bir sunucuyu kaydedince aynı `host.id`'li tüm sekmelerde `tab.host` yeni kayıtla değiştirilir.
  Kimlik doğrulama değiştiyse (auth, kullanıcı, anahtar yolu ya da yeni/silinen parola) sekmedeki tek seferlik
  `tab.secret` de silinir (eski parola yeni ayarla denenmesin).
- **Bağlı olmayan sekmeler** (`statuses` `error` ya da `closed`): bağlantıyı etkileyen bir alan değiştiyse (host, port,
  user, auth, keyPath, parola) sekme **kendiliğinden yeniden bağlanır** (`reconnectTab`). Yalnız ad/grup değiştiyse
  yeniden bağlanmaz, yalnız başlık güncellenir.
- **Bağlı ve çalışan sekmeler** (`online`, `connecting`): oturum **kesilmez**, çalışan komut etkilenmez. Ad ve grup
  hemen güncellenir; bağlantı ayarları bir sonraki bağlantıda (yeniden bağlan, yeni sekme) geçerli olur. Bağlantıyı
  etkileyen alan değiştiyse bir kez bilgi verilir (toast): "Açık oturumlar sürüyor; yeni ayarlar yeniden bağlanınca
  geçerli olur." (`host.editLiveNote`).
- Sunucu silme davranışı değişmez (sekmeler zaten kapanıyor).

### Bitti ölçütü ve doğrulama
- Sürüklerken diğer satırlar kayarak yer açıyor; Esc ile iptal eski sırayı geri getiriyor; bırakınca kalıcı.
- Parolayla açılıp hata veren sekme, sunucu anahtara çevrilip kaydedilince kendiliğinden anahtarla bağlanıyor.
- Bağlı sekmede `top` çalışırken sunucunun adı/portu değiştirilince oturum kopmuyor, ad güncelleniyor, bilgi çıkıyor.
- `npm run build`. Sürüm 0.6.7 → 0.6.8, `docs/DEGISIKLIKLER.md`, `docs/OZELLIKLER.md`.
