# Plan: Modern ambient gradient arka planlar ("Kehribar Sis") — TEK-803

Tarih: 2026-12-12 · Hazırlayan: Lead · Uygulayan (önerilen): BatuPC
Tasarım kaynağı: `design/ambient-arka-plan-gemini.html` (Gemini taslağı, `.preset-amber`, `.ambient-dots`, `.ambient-orb`)

## Amaç ve kapsam
Düz `bg-obsidian-*` yüzeylerin bir kısmını, taslaktaki "Sıcak Obsidyen & Kehribar" havasında çok hafif radial gradient
arka planlarla değiştirmek. Okunabilirlik gereken yerler (terminal, SFTP listesi, editör, inputlar, tablolar) düz kalır.

Kapsam dışı: taslaktaki ön ayar seçici (İndigo/Karbon), sahte sunucu verisi, komut paleti yeniden tasarımı, yeni ikon/düzen.

## Uyarlama (taslaktan farklar ve nedeni)
- Renkler sabit hex değil, CSS değişkeni: koyu ve açık temada ayrı değer (açık temada da çalışmalı). Kehribar tonu
  uygulamanın kendi `--accent-strong` (245 158 11) rengi; taslaktaki turuncu (249 115 22) değil.
- Parlak "orb" için `filter: blur(95px)` yerine doğrudan radial-gradient (WebView2'de blur filtresi + animasyon GPU'yu
  gereksiz yorar). Animasyon yalnız boş ekranda, 9 sn yavaş süzülme; `reduce-motion` açıksa durur (mevcut kural zaten keser).
- Nokta matrisi (`.noise-bg`) korunur ama kenarlara doğru maskeyle söner (taslaktaki `.ambient-dots` mantığı).
- Ayarlar > Görünüm'e "Arka plan efektleri" anahtarı (varsayılan açık). Kapalıyken her şey bugünkü düz görünüme döner.

## Mimari
Tek yer: `src/index.css`. Bileşenlere yalnız sınıf adı eklenir, mantık değişmez.

1. Değişkenler (`:root, .dark` ve `.light` içine):
   - `--amb-warm`: kehribar sis rengi + alfa. Koyu: `rgb(245 158 11 / .065)`; açık: `rgb(217 119 6 / .07)`.
   - `--amb-warm-soft`: aynı renk, yarı alfa (koyu .03 / açık .035).
   - `--amb-cool`: karşı köşe soğuk sis. Koyu: `rgb(56 72 102 / .10)`; açık: `rgb(100 116 139 / .07)`.
   - `--amb-core`: merkez vinyet üst rengi. Koyu: `rgb(19 22 31)`; açık: `rgb(255 255 255)`.
2. Sınıflar (`@layer components`), hepsi yalnız `background-image` ekler; taban renk mevcut `bg-obsidian-*` sınıfında kalır:
   - `.amb-canvas` (boş ekran, en belirgin): sağ-üst sıcak elips + sol-alt soğuk elips + merkez vinyet
     (taslaktaki `.preset-amber`'in üç katmanı, değişkenlerle).
   - `.amb-surface` (ana içerik alanı `<main>`): aynı iki elips, alfa yarıya (`--amb-warm-soft`), vinyet yok.
     Dashboard, Snippets, Ayarlar sayfaları kendi arka planı olmadığından bunu otomatik alır.
   - `.amb-side` (kenar çubukları: sunucu listesi, Ayarlar nav, Snippets aside): üstten aşağı çok hafif dikey
     linear-gradient + sol-üst köşede küçük sıcak elips.
   - `.amb-bar` (üst başlık çubuğu): soldan sağa `--amb-warm-soft` → saydam linear-gradient (logo tarafı sıcak).
   - `.amb-panel` (modal panelleri ve komut paleti): panelin üst kenarında yatay, alçak sıcak elips (üstten ışık).
   - `.amb-dots` (yalnız boş ekran, `absolute inset-0 pointer-events-none`): `.noise-bg` deseni + radial `mask-image`.
   - `.amb-orb` (yalnız boş ekran): `absolute`, ~460x320, `radial-gradient(closest-side, var(--amb-warm), transparent)`,
     `animation: ambFloat 9s ease-in-out infinite`.
3. Kapatma: `html.no-ambient .amb-canvas, ... .amb-panel { background-image: none; }` ve
   `html.no-ambient .amb-dots, html.no-ambient .amb-orb { display: none; }`.
   `applyGlobal` (`src/lib/settings.ts`) içinde `classList.toggle("no-ambient", !s.appearance.ambient)`.

## Uygulama yerleri
| Yer | Dosya | Değişiklik |
|---|---|---|
| Boş ekran (sekme yok) | `src/App.tsx` (`main.hint` bloğu) | `relative overflow-hidden amb-canvas` + `amb-dots` + `amb-orb` katmanları; ortada amblem (`>_` kutusu, mevcut logo stili, saydam yüzey), mevcut `main.hint` metni (Ctrl+K `kbd` içinde), iki küçük çip: "Komut paleti" (`setShowPalette(true)`) ve "Sunucu ekle" (`setHostForm({ host: null })`). |
| Ana alan | `src/App.tsx` `<main>` | `noise-bg` yerine `amb-surface` (taban `bg-obsidian-900` kalır). |
| Sunucu listesi | `src/App.tsx` `<aside>` | `amb-side` ekle. |
| Başlık çubuğu | `src/App.tsx` `<header>` | `amb-bar` ekle. |
| Ayarlar nav | `src/components/settings/SettingsPage.tsx:35` | `amb-side` ekle. |
| Snippets aside | `src/components/SnippetsPage.tsx:165` | `amb-side` ekle. |
| Modallar | `src/components/Dialogs.tsx:64` (`data-modal-panel`), `src/components/Modals.tsx:90` (palet) | `amb-panel` ekle. |
| Ayar | `src/types.ts`, `src/lib/settings.ts` (varsayılan `ambient: true`, `sanitize` içinde `bool`), `src/components/settings/Appearance.tsx`, `src/lib/i18n/settings.ts` | "Arka plan efektleri" / "Background effects", yardım: "Hafif renk geçişli arka planlar." / "Subtle gradient backgrounds." Eski ayar dosyasında alan yoksa varsayılan açık. |

Dokunulmayacak: `TerminalView` (xterm `--term-bg`), `SftpPanel`, `EditorDialog`/`BashEditor`, inputlar, toast, context menüler, Dashboard kartları.

## Uygulama sonucu (TEK-804, v0.6.2)
Plandaki ilk alfa değerleri değiştirilmeden kullanıldı. Koyu: warm .065, warm-soft .03, cool .10, core `19 22 31`.
Açık: warm .07, warm-soft .035, cool .07, core `255 255 255`.
Plandan farklar: başlıkta sıcak ton `--amb-warm` ile başlar; oturum görünümüne (`SessionView`) düz taban verildi
(yarı saydam SFTP paneline sis sızmasın); efektler kapalıyken ana alanda eski nokta deseni kalır.

## Riskler / açık sorular
- Açık temada etki fark edilmeyebilir ya da kirli görünebilir: alfa değerleri ilk deneme; BatuPC ekranda bakıp gerekirse
  ±%30 içinde ayarlasın, değeri docs'a yazsın.
- Gradient bantlaşması (banding) koyu temada olabilir; görülürse `.amb-canvas`'a çok düşük alfalı nokta deseni yeterli.
- Ayar şeması değişiyor: yedek içe aktarma (`replaceSettings` → `sanitize`) eski yedekte alanı varsayılanla doldurmalı.

## İş listesi (tek iş, tek dal; sıralı)
1. CSS değişkenleri + sınıflar + `no-ambient` (`src/index.css`). Bitti: sınıflar koyu/açık temada derleniyor.
2. Ayar alanı + anahtar + TR/EN metin. Bitti: anahtar kapatınca tüm gradientler kalkıyor, yeniden açılınca geliyor.
3. Sınıfları tablodaki yerlere ekle, boş ekranı yeniden yap. Bitti: sekme yokken yeni boş ekran; Dashboard/Ayarlar/Snippets
   ana alanında hafif sis; terminal ve SFTP görünümü değişmemiş.
4. Sürüm 0.6.1 → 0.6.2 (PATCH): `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`.
5. Docs: `docs/DEGISIKLIKLER.md` girdisi, `docs/OZELLIKLER.md` (Görünüm), gerekirse bu plana son alfa değerleri.

Doğrulama (BatuPC): `npm run build` geçer; `npm run tauri dev` ile koyu + açık tema, anahtar açık/kapalı, "Animasyonları
azalt" açıkken orb durgun; ekran görüntüsü (boş ekran koyu/açık, Ayarlar) rapora eklenir.
Kullanıcı testi: `C:\dev\TeknoTerm` → `git pull` → `dev.bat`.

Önerilen ajan: BatuPC (kullanıcının isteği; Windows'ta `tauri dev` ile görsel kontrol yapabilir). İnceleme: yok (arayüz işi).
Merge: kullanıcı main'e merge istedi; BatuPC merge edip main'e push eder, tag yok.

## Ek (TEK-803, v0.6.4)
Planda atlanan `.ambient-grid-lines` (96px ızgara) eklendi; güncel değerler `docs/DEGISIKLIKLER.md` v0.6.4 girdisinde.
