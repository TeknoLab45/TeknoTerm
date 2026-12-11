# TeknoTerm açık tema planı

Issue: TEK-778 · Hazırlayan: Lead · Tarih: 2026-12-12 · Taban: `agent/tek-778-vite-watch` `533637c` · Uygulayan: BatuPC

## Amaç ve kapsam
Sağ üstteki tema düğmesi (`src/App.tsx`, `THEME_KEY`) gerçekten çalışsın ve açık tema her ekranda okunaklı, tutarlı
ve "kusursuz" görünsün. Koyu tema görünüşü değişmez (yalnız aşağıda belirtilen küçük kontrast düzeltmesi).

Kapsam: başlık, sidebar, sekmeler, oturum (telemetri, terminal, SFTP), Snippetler sayfası ve bash editörü, Dashboard
(kartlar/liste/kompakt, grafikler), tüm modal/diyalog/menü/toast'lar, kaydırma çubukları, form denetimleri, açılış.
Kapsam dışı: yeni renk teması seçenekleri (yalnız Koyu / Açık / Sistem).

## 1. Mevcut durum (Lead incelemesi)

Mekanizma: `index.css` içinde `obsidian` (yüzey) ve `slate` (metin) tonları CSS değişkeni; `.light` sınıfı bunları
ters çeviriyor; `App.tsx` `<html>`'e `dark`/`light` ekliyor ve `localStorage`'a yazıyor.

**Benim ölçümüm:** dalın son halini (`533637c`) derleyip headless Chromium'da Tauri API'sini taklit ederek açtım.
Düğmeye tıklayınca `<html>` sınıfı değişiyor ve sidebar, başlık, sekme şeridi, SFTP, Snippetler ve Dashboard açık
renge geçiyor. Yani kod bu dalda çalışıyor; kullanıcının "çalışmıyor, hep koyu" görmesinin olası nedenleri:

1. Kullanıcının çalıştırdığı uygulama bu dal değil (kurulu `v0.2.1` ya da `C:\dev\TeknoTerm` başka dalda / Vite
   `tailwind.config.js` değişikliğinden sonra yeniden başlatılmadı). **İlk iş bunu laptopta doğrulamak (T0).**
2. Açık temada bile ekranın en büyük alanları koyu kalıyor, bu yüzden "değişmedi" izlenimi oluşuyor:
   - Terminal: `TerminalView.tsx:36` xterm teması sabit koyu (`#0a0c0f`), `TerminalView.tsx:123,136` ve
     `SessionView.tsx:142` kap arka planı `bg-[#0a0c0f]`.
   - Dosya editörü: `EditorDialog.tsx:68` `bg-[#090b0e]` + `text-emerald-300`.
   - Açılışta `index.html` `class="dark"` sabit; tema React efektinde uygulandığı için açık temada her açılışta
     koyu bir an yanıp sönüyor.

**Açık temadaki renk sorunları (ekran görüntüsünde gözlenen + kod taraması):**

| Sorun | Yer | Ölçüm (beyaz zemin) |
|---|---|---|
| Amber metin okunmuyor: seçili sunucu adı, "beta" rozeti, aktif görünüm düğmesi, "bilgisayardan seçin", Kartlar | `text-amberwarm-400` 28 yer (App 8, SnippetsPage 9, SftpPanel 7, Dashboard 5, diğer) | #FBBF24 → **1.67:1** (en az 4.5 gerekir) |
| Kırmızı hata metinleri soluk | `text-rose-400` 11 yer | ~2.9:1 |
| Yeşil/turkuaz metin soluk | `text-emerald-300/500`, bash editöründe `text-emerald-500`, `text-sky-500`, `text-orange-500`, BUILTIN'lerde `text-amberwarm-400` | 2.2–3.0:1 |
| İkincil metin sınırda | `slate-500` (#64748B) `obsidian-800` hover zemininde | 4.17:1 |
| Pasif/placeholder metin | `slate-600` (#94A3B8) | 2.56:1 |
| Snippet "Kaydet" pasifken | amber yazı + düşük opaklık | okunmuyor |
| Noktalı arka plan deseni | `.noise-bg` beyaz nokta (açıkta görünmez) | — |
| Gölgeler | `shadow-2xl` (7 yer) açık zeminde ağır ve gri | — |
| Modal karartması | `bg-black/70`, `bg-black/65` açık temada fazla sert | — |
| Yerel form denetimleri | `<select>` açılır listesi, checkbox, radio (8 yer) koyu kalıyor/uyumsuz | `color-scheme` tanımlı değil |
| Grafik renkleri | `Dashboard.tsx:315–332` sabit hex (`#f59e0b`, `#38bdf8`, `#34d399`, `#a78bfa`) | açık zeminde sky/emerald çizgiler soluk |
| Terminal ANSI renkleri | xterm varsayılan 16 renk; açık zeminde sarı/beyaz/açık yeşil okunmaz | — |

## 2. Mimari karar ve neden

**Anlamsal renk belirteçleri (semantic tokens), mevcut ölçeği bozmadan.** Yüzey (`obsidian-*`) ve metin (`slate-*`)
değişkenleri kalır (zaten çalışıyor, tüm sınıfları değiştirmek büyük ve riskli bir diff olur). Sorunlu olan
**vurgu/durum metin renkleri** için CSS değişkenli yeni belirteçler eklenir ve yalnız *metin* kullanımları bunlara
taşınır. `bg-amberwarm-500` gibi dolgu kullanımları (amber butonlar, noktalar) iki temada aynı kalır.

Neden: `amberwarm-400`'ı doğrudan değişkene çevirmek amber buton zeminlerini (bg-amberwarm-400 hover, 11 yer) açık
temada kahverengiye çevirirdi. Metin ve dolgu ayrılmalı.

### 2.1 Belirteç tablosu (değerler son; kontrastlar hesaplandı)

`index.css` (`:root, .dark` ve `.light`), `tailwind.config.js` içinde `rgb(var(--x) / <alpha-value>)` olarak:

| Belirteç (Tailwind adı) | Kullanım | Koyu | Açık | Açık kontrast (beyaz / #F8F9FB) |
|---|---|---|---|---|
| `accent` (`text-accent`) | amber vurgu metni, seçili öğe, link | #FBBF24 | **#B45309** | 5.0 / 4.8 |
| `accent-strong` | amber metin + kalın/küçük yazı, aktif ikon | #F59E0B | **#92400E** | 7.1 / 6.7 |
| `danger` | hata metni, sil menü öğesi | #FB7185 | **#B91C1C** | 6.5 / 6.1 |
| `success` | bağlı, başarılı metin | #34D399 | **#15803D** | 5.0 / 4.8 |
| `info` | bilgi metni, değişken (bash) | #38BDF8 | **#0369A1** | 5.9 / 5.6 |
| `warn` | uyarı metni (yüksek CPU vb.) | #FBBF24 | **#A35A00** | 5.2 / 5.0 |

Metin ölçeği açık temada güncellenir (koyu değişmez):

| Değişken | Şu an (açık) | Yeni (açık) | Neden |
|---|---|---|---|
| `--s-500` | 100 116 139 (#64748B) | **91 102 120 (#5B6678)** | hover zemininde 4.17 → 5.1 |
| `--s-600` | 148 163 184 (#94A3B8) | **138 148 166 (#8A94A6)** | placeholder/pasif 2.56 → 3.06 (yalnız dekoratif/pasif metin için) |

Yüzey ölçeği açık temada aynen kalır (950 #F4F5F7 uygulama zemini, 900 #FFFFFF ana içerik, 850 #F8F9FB sidebar/şerit,
800 #EEF0F4 hover/kart içi, 750 #E6E9EF, 700 #D9DDE5 kenarlık, 600 #C5CBD6 güçlü kenarlık). Ek değişkenler:

| Değişken | Koyu | Açık | Kullanım |
|---|---|---|---|
| `--overlay` | `0 0 0 / .70` | `15 23 42 / .35` | modal karartması (`bg-overlay`) |
| `--shadow-pop` | mevcut `shadow-2xl` | `0 10px 30px -8px rgb(15 23 42 / .18), 0 0 0 1px rgb(15 23 42 / .04)` | menü, popover, modal (`shadow-pop`) |
| `--noise` | `rgba(255,255,255,.025)` | `rgba(15,23,42,.035)` | `.noise-bg` |
| `--term-bg` | #0A0C0F | #FBFBFC | terminal kabı + xterm |
| `--editor-bg` | #090B0E | #FBFBFC | dosya editörü, bash editörü |
| `--sel` | #2F3644 | #CFE3FF | metin seçimi (`::selection`) |
| `--chart-cpu/ram/rx/tx` | #F59E0B / #38BDF8 / #34D399 / #A78BFA | #D97706 / #0284C7 / #059669 / #7C3AED | Dashboard sparkline/çubuk |

Amber dolgu butonlarının yazısı (`text-[#090A0D]`) iki temada aynı kalır (amber-500 üzerinde 9.2:1).

### 2.2 Terminal renk şemaları (xterm `ITheme`, 16 ANSI)

Açık tema (zemin #FBFBFC; tüm renkler zemine karşı ≥ 4.5:1, "white"/"brightWhite" okunur gri):

| Anahtar | Değer | Anahtar | Değer |
|---|---|---|---|
| background | #FBFBFC | foreground | #1F2937 |
| cursor | #B45309 | cursorAccent | #FBFBFC |
| selectionBackground | #CFE3FF | selectionForeground | #0F172A |
| black | #1F2937 | brightBlack | #4B5563 |
| red | #B91C1C | brightRed | #DC2626 |
| green | #15803D | brightGreen | #047857 |
| yellow | #A16207 | brightYellow | #B45309 |
| blue | #1D4ED8 | brightBlue | #2563EB |
| magenta | #A21CAF | brightMagenta | #9333EA |
| cyan | #0E7490 | brightCyan | #0369A1 |
| white | #6B7280 | brightWhite | #374151 |

Koyu tema: mevcut değerler (bg #0A0C0F, fg #E2E8F0, cursor #FBBF24, selection #2F3644) + açıkça yazılmış 16 renk
(xterm varsayılanlarıyla aynı kalabilir; ama tek dosyada `terminalThemes.ts` içinde iki şema birlikte durur).

Tema değişince açık terminaller **yeniden bağlanmadan** güncellenir: `term.options.theme = ...` (xterm 5 destekler).

### 2.3 Tema seçimi ve açılış
- Üç durum: **Koyu / Açık / Sistem**. Düğme tek tıkla Koyu↔Açık değiştirir; sağ tık (ya da palet "Tema: ...")
  ile Sistem seçilir. Sistem modunda `matchMedia('(prefers-color-scheme: dark)')` dinlenir.
- Tema durumu tek yerde: `src/lib/theme.ts` (`getTheme`, `setTheme`, `useTheme()` hook; `<html>` sınıfı,
  `color-scheme`, `localStorage`). `TerminalView`, `BashEditor`, `Dashboard` buradan okur.
- Yanıp sönmeyi önleme: `index.html` `<head>`'e küçük satır içi betik: `localStorage`'dan temayı okuyup React
  yüklenmeden `<html>` sınıfını ve `style.colorScheme`'i ayarlar. `class="dark"` sabiti kaldırılır.
- `:root.dark { color-scheme: dark }`, `:root.light { color-scheme: light }` → yerel `select`, checkbox, radio,
  kaydırma çubuğu ve açılır liste doğru temada.
- Tauri penceresi: `getCurrentWindow().setTheme(...)` (Windows'ta sistem diyaloglarının – dosya seç/kaydet – teması
  için; capability'ye `core:window:allow-set-theme` eklenir). Pencere açılış zemini için `tauri.conf.json`
  `backgroundColor` koyu kalabilir; satır içi betik ilk boyamada düzeltir.

## 3. İş listesi (tek dal, BatuPC)

Dal: `agent/tek-778-acik-tema`, `agent/tek-778-vite-watch`'tan (`533637c` ya da o dalın en son hali). Paketler sırayla.

- **T0 Yeniden üretme (önce, 5 dk).** Laptopta `C:\dev\TeknoTerm`'in hangi dal/SHA'da olduğunu, `dev.bat`'ın
  yeniden başlatıldığını kontrol et; düğmeye basıp `<html>` sınıfının değiştiğini DevTools (Ctrl+Shift+I, dev
  derlemede açık) ile gör. Sonucu raporda yaz: "düğme hiç çalışmıyordu" mu, "çalışıyor ama koyu alanlar kalıyordu" mu.
  Çalışmıyorsa nedeni bul ve önce onu düzelt.
- **T1 Tema altyapısı.** `src/lib/theme.ts`, `index.html` satır içi betik, `color-scheme`, Sistem modu, Tauri
  `setTheme`. Bitti: uygulama açık temada açıldığında koyu yanıp sönme yok; `select` açılır listesi açık temada açık.
- **T2 Belirteçler.** `index.css` + `tailwind.config.js`: bölüm 2.1'deki tüm değişkenler ve Tailwind adları
  (`accent`, `accent-strong`, `danger`, `success`, `info`, `warn`, `overlay`, `shadow-pop`, `term-bg`, `editor-bg`,
  `chart-*`), `::selection`, `.noise-bg`, `--s-500/600` açık değerleri.
- **T3 Sınıf taraması.** Metin kullanımları belirteçlere:
  - `text-amberwarm-400/500` → `text-accent` / `text-accent-strong` (28 + 3 yer); `hover:text-amberwarm-400` dahil.
  - `text-rose-400/500` → `text-danger`; `text-emerald-*` → `text-success`; seviye renkleri (`levelText`) →
    `success/warn/danger`.
  - `bg-black/70|65` → `bg-overlay`; `shadow-2xl` → `shadow-pop`.
  - `bg-[#0a0c0f]` → `bg-term-bg`; `bg-[#090b0e]` → `bg-editor-bg`; editör metni `text-emerald-300` → `text-slate-200`.
  - Seçili/aktif zeminler (`bg-amberwarm-500/10` vb.) iki temada da kalabilir; açık temada kenarlık `border-amberwarm-500/40`
    yeterli görünmüyorsa `/60`.
  - Pasif "Kaydet" vb.: `disabled:opacity-40` yerine pasif durumda `text-slate-500 bg-obsidian-800` (her iki tema).
  Bitti: `grep -rnE "text-(amberwarm|rose|emerald|sky|orange|violet)-|bg-black/|\[#0a0c0f\]|\[#090b0e\]" src` yalnız
  bilinçli dolgu kullanımlarını gösteriyor (listeyi rapora yaz).
- **T4 Terminal.** `src/lib/terminalThemes.ts` (bölüm 2.2), `TerminalView` `useTheme()` ile seçer ve değişimde
  `term.options.theme` günceller; kap arka planı `bg-term-bg`. Bağlanılıyor katmanı ve terminal alt başlığı da açıkta
  uyumlu. Bitti: açık temada `ls --color`, `htop`, `git diff` çıktısı okunur; tema değişince oturum kopmaz.
- **T5 Bash editörü ve dosya editörü.** `BashEditor.tsx` token sınıfları tema-duyarlı: yorum `text-slate-500 italic`,
  string `text-success`, değişken/atama `text-info`, operatör `text-danger`, bayrak `text-violet-600 dark:text-violet-400`,
  sayı `text-warn`, keyword `text-fuchsia-700 dark:text-fuchsia-400`, builtin `text-accent`, komut `text-accent-strong`.
  (Tailwind `darkMode: "class"` zaten açık; `dark:` öneki kullanılabilir.) Satır numarası sütunu `text-slate-500`.
- **T6 Dashboard.** Sparkline/çubuk renkleri `chart-*` değişkenlerinden (`getComputedStyle` ya da `currentColor` ile
  `text-chart-cpu` sınıfı); çubuk zemini `bg-obsidian-800`; eşik renkleri `success/warn/danger`. Üç görünümde de kontrol.
- **T7 Bileşen tek tek gözden geçirme (açık temada).** Başlık (Ctrl+K kutusu, ev/Snippetler/tema düğmeleri aynı
  boyut), sidebar (seçili, hover, durum noktaları, grup başlığı), sekmeler (aktif/pasif, sabitli iğne, sürüklenen
  sekme), `+` açılır listesi (pasif "Zaten açık" öğeler), telemetri hapları ve çubukları, görünüm seçici, SFTP
  (satır seçimi, breadcrumb düzenleme kutusu, yükleniyor katmanı, sürükle-bırak alanı), ContextMenu (danger öğe,
  ayırıcı, kısayol ipucu), ConfirmDialog/PromptDialog, İzinler diyaloğu, palet, toast, Snippetler alt sidebar'ı,
  "Çalıştır" açılır listesi ve Sonuçlar paneli kartları (durum renkleri), host formu.
  Kural: hiçbir metin < 4.5:1 (büyük/kalın başlık ≥ 3:1), hiçbir kenarlık/ayırıcı kaybolmamalı, odak halkası
  (`focus:border-amberwarm-500`) iki temada görünür.
- **T8 Koyu tema regresyonu.** Aynı ekranlar koyu temada değişmemiş olmalı (belirteçlerin koyu değerleri mevcut
  renklerle aynı; tek bilinçli fark yok).
- **T9 Dokümantasyon.** `docs/MIMARI.md`'ye "Tema" bölümü (belirteç tablosu, yeni renk eklerken kural: metin için
  belirteç, dolgu için sabit amber), `docs/DEGISIKLIKLER.md` girişi, `docs/README.md` indeksine bu plan.

## 4. Doğrulama
- `npm run build` ve yerelde `cargo check` (yalnız capability değişirse).
- Laptopta `tauri dev`: her ekranın **açık ve koyu** ekran görüntüsü (başlık+sidebar+oturum split, Snippetler,
  Dashboard kartlar/liste, bir modal, bir sağ tık menüsü, açık terminal içinde renkli çıktı). Görüntüleri issue
  yorumuna ek olarak koy; kullanıcı renkleri bunlardan onaylar.
- Kontrast: değerler bölüm 2'de hesaplandı; yeni renk eklenirse aynı kural (≥ 4.5:1).
- Tema geçişinde açık SSH oturumu kopmuyor, SFTP listesi kaybolmuyor.

## 5. Riskler ve açık noktalar
- T0'da düğmenin laptopta gerçekten hiç çalışmadığı görülürse neden bu planın dışında olabilir (ör. WebView2'de
  `localStorage` ya da derleme farkı); BatuPC önce onu düzeltip rapora yazar.
- `dark:` öneki ile CSS değişkenli belirteçler karışık kullanılırsa tutarsızlık olur: tercih belirteç; `dark:`
  yalnız bash editörü gibi çok renkli yerlerde.
- Terminal içindeki uygulamalar (vim, htop) kendi 256/truecolor renklerini kullanır; açık zeminde bazıları soluk
  kalabilir. Bu normal; istenirse ileride "terminal her zaman koyu" seçeneği eklenir (kapsam dışı, kullanıcı
  isterse).

## 6. Merge
Kullanıcı bu iş için merge/tag istemedi. Dal push edilir, `main`'e merge edilmez; kullanıcı laptopta dev modda
dener. Merge/tag kullanıcı isterse yapılır.
