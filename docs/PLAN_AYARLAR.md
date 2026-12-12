# Ayarlar sayfası planı

Issue: TEK-782 · Hazırlayan: Lead · Tarih: 2026-12-12 · Taban: `main` `604be60` (v0.3.1) · Uygulayan: BatuPC

## Amaç ve kapsam
Üst çubukta, Dashboard (ev) düğmesinin yanında dişli ikonlu bir **Ayarlar** düğmesi. Tıklanınca Snippetler gibi
**tek** bir sekme açılır (ikinci tıklama aynı sekmeye geçer). Sayfanın solunda alt kenar çubuğu (bölümler), sağda
bölümün ayarları. Değişiklikler **anında uygulanır ve kaydedilir** ("Kaydet" düğmesi yok); her bölümde
"Varsayılana döndür".

Kullanıcının istedikleri: terminal yazı tipi/boyutu ve görünümü, program görünümü, Türkçe/İngilizce, veri yenileme
süresi (1–5 sn), tüm ayarların dışa/içe aktarılması (sunucular dahil/hariç, parolalar ve anahtarlar dahil/hariç).
Bunlara ek olarak aşağıda "ek" diye işaretli, düşük maliyetli ve işe yarar ayarlar önerildi.

Kapsam dışı (sonraki iş): port yönlendirme (tunnel), keepalive/otomatik yeniden bağlanma, kısayolları değiştirme,
eklenti/tema mağazası, bulut senkronu, otomatik güncelleme.

## Bölümler ve ayarlar

| Bölüm | Ayar | Değerler (varsayılan kalın) | Nerede uygulanır |
|---|---|---|---|
| **Genel** | Dil | **Türkçe** / English | tüm arayüz (aşama 2) |
| | Açılışta göster | **Boş ekran** / Dashboard | `App.tsx` ilk `activeId` |
| | Bağlı oturum varken kapatırken sor (ek) | **açık** / kapalı | pencere kapat düğmesi |
| **Görünüm** | Tema | **Koyu** / Açık / Sistem | mevcut `theme.ts` (taşınmaz, bağlanır) |
| | Arayüz ölçeği (ek) | 90 / **100** / 110 / 125 % | `<html>` `font-size` ya da `zoom` |
| | Kenar çubuğu açılışta açık | **açık** / kapalı | mevcut `teknoterm.sidebar` |
| | Animasyonları azalt (ek) | **kapalı** / açık | `<html>` sınıfı `reduce-motion` |
| **Terminal** | Yazı tipi | **JetBrains Mono** / Cascadia Mono / Consolas / Courier New / özel (metin) | xterm `fontFamily` |
| | Yazı boyutu | 10–24, **13** | xterm `fontSize` |
| | Satır yüksekliği | 1.0–1.6, **1.0** | xterm `lineHeight` |
| | Harf aralığı (ek) | 0–2 px, **0** | xterm `letterSpacing` |
| | İmleç biçimi | **Blok** / Alt çizgi / Dikey çizgi | xterm `cursorStyle` |
| | İmleç yanıp sönsün | **açık** / kapalı | xterm `cursorBlink` |
| | Geri kaydırma satırı | 1000 / **5000** / 10000 / 50000 | xterm `scrollback` |
| | Renk şeması | **Temaya uygun** (mevcut koyu/açık) / 2–3 ek şema | `terminalThemes.ts` |
| | Seçince kopyala (ek) | **kapalı** / açık | `onSelectionChange` |
| | Sağ tık | **Menü** / Yapıştır | `TerminalView` contextmenu |
| | Zil (ek) | **kapalı** / görsel | xterm `onBell` → sekmede kısa vurgu |
| | Önizleme | ayarların uygulandığı küçük sahte terminal metni | sayfa içi |
| **Bağlantı** | Veri yenileme süresi | 1 / 2 / **3** / 4 / 5 / 10 sn | `SessionView` telemetri (şu an sabit 5000 ms) **ve** Dashboard varsayılanı |
| | Snippet komut zaman aşımı varsayılanı | **30** sn (mevcut `teknoterm.runTimeout`) | `SnippetsPage` |
| | Yeni sunucu varsayılanları (ek) | kullanıcı (**root**), port (**22**), grup | `HostForm` boş form |
| | Çok satırlı komutta onay iste | **açık** / kapalı | `App.tsx` `runSnippet` |
| **Dosyalar** (ek) | Gizli dosyaları göster | **açık** / kapalı | `SftpPanel` |
| | Silmeden önce onay | **açık** / kapalı | `SftpPanel` |
| **Güvenlik** (ek) | Bilinen sunucu anahtarları | liste (host:port, parmak izi kısaltması) + tek tek sil | yeni Rust komutları |
| | Kayıtlı parolaları temizle | tüm sunucuların keyring kayıtlarını sil (onaylı) | mevcut `secret_delete` |
| **Yedekleme** | Dışa aktar / İçe aktar | aşağıda | aşama 3 |
| **Hakkında** (ek) | sürüm, lisans, veri klasörünü aç, kısayol listesi (salt okunur) | | |

Not: Dashboard'daki sayfa içi yenileme seçicisi kalır ama aynı ayarı okur/yazar (iki ayrı değer olmaz). Rust
`monitor_start` zaten 1000–60000 ms aralığına kıstırıyor; değişiklik gerekmez.

## Mimari ve neden
- **Ayar deposu: `src/lib/settings.ts`**, `theme.ts` ile aynı kalıp (`useSyncExternalStore`, modül düzeyi dinleyiciler).
  `Settings` tipi (`src/types.ts`) + `DEFAULTS` + `getSettings()`, `setSettings(patch)`, `resetSection(name)`,
  `useSettings()`. Kayıt **tek** `localStorage` anahtarında: `teknoterm.settings` (JSON, `version: 1`). Okurken
  `{...DEFAULTS, ...kayıt}` ile birleşir, bilinmeyen/bozuk değer varsayılana düşer (her alan için küçük doğrulayıcı).
  Neden localStorage: tema ve diğer arayüz tercihleri zaten orada; tema `index.html` satır içi betiğiyle React'ten
  önce uygulanıyor, store.json'a taşımak yanıp sönme ve async yükleme getirir. Ayarlar gizli bilgi içermez.
- **Eski anahtarların göçü**: ilk açılışta `teknoterm.sidebar`, `teknoterm.runTimeout`, Dashboard aralık anahtarı
  okunup `teknoterm.settings`'e taşınır. Tema `teknoterm.theme` anahtarında **kalır** (satır içi betik onu okuyor);
  settings sayfası `theme.ts`'i kullanır, dışa aktarımda tema da yazılır.
- **Ayarlar sekmesi**: `SNIPPETS_TAB` kalıbının aynısı, `SETTINGS_TAB = "__settings__"`, `settingsOpen` durumu,
  sekme şeridinde dişli ikonlu sekme, sabitle/kapat menüsü, sürükle. `App.tsx` içindeki snippet sekmesine özel
  kodu (strip, closeMany, menü) "özel sayfa sekmeleri" listesine genelleştir; iki kopya yazma.
- **Sayfa**: `src/components/settings/SettingsPage.tsx` (sol alt kenar çubuğu + içerik) ve bölüm başına küçük dosya
  (`General.tsx`, `Appearance.tsx`, `Terminal.tsx`, ...). Yalnız `src/components/form` denetimleri (`Switch`,
  `Segmented`, `Select`, `Combobox`, `Field`) kullanılır; yeni yerel `<select>`/checkbox yok. Üstte arama kutusu
  (ek, ayar adına göre filtre) isteğe bağlı; vakit kalırsa.
- **Terminale canlı uygulama**: `TerminalView` `useSettings()` ile terminal alanlarını okur; değişince
  `term.options.X = ...` ve `fit.fit()` (oturum kopmaz). Tema değişimi için bugün yapılan şeyin aynısı.
- **Dil (i18n)**: kütüphane yok. `src/lib/i18n.ts`: `tr` ve `en` sözlükleri (düz anahtar → metin, `{n}` gibi basit
  yer tutucular), `useT()` hook'u ve `t()` (hook dışı yerler için). Türkçe kaynak dil; eksik İngilizce anahtar Türkçeye
  düşer. Tip güvenliği: `type Key = keyof typeof tr`. Neden kütüphane yok: tek dilli küçük uygulama, ~300 metin;
  i18next paketi ve yükleme karmaşıklığı gereksiz.
  - Rust'tan gelen hata metinleri Türkçe kalır (bilinen kısıt, dokümana yaz). Kurulum (NSIS) Türkçe kalır.
  - Tarih/sayı biçimi `Intl` ile seçili dile göre.
- **Ayarlar sayfasına ek giriş yolları**: komut paletine "Ayarlar", `Ctrl+,` kısayolu.

## Dışa/İçe aktarma tasarımı (aşama 3)
**Dosya biçimi** (`.teknoterm.json`, düz JSON):
```json
{
  "format": "teknoterm-backup", "version": 1, "app": "0.4.0", "createdAt": "2026-12-12T10:00:00Z",
  "settings": { ... }, "theme": "dark",
  "hosts": [ ... ], "snippets": [ ... ], "knownHosts": { ... },
  "secrets": { "kdf": "argon2id", "salt": "...", "nonce": "...", "cipher": "aes-256-gcm", "data": "..." }
}
```
Her bölüm isteğe bağlıdır; dosyada olmayan bölüm içe aktarmada atlanır.

**Dışa aktar penceresi**: onay kutuları
- Ayarlar (her zaman açık), Snippetler, Sunucular, Bilinen sunucu anahtarları,
- "Parolaları ve anahtarları dahil et" (yalnız Sunucular seçiliyse etkin). Seçilirse **zorunlu** dışa aktarma
  parolası iki kez sorulur (en az 8 karakter); altında uyarı: "Bu parola olmadan dosya açılamaz; parolayı kaybederseniz
  kurtarma yok".
  - Kapsam: keyring'deki sunucu parolaları / anahtar parolaları; ve isteğe bağlı ayrı onay kutusu "Özel anahtar
    dosyalarını da ekle" (`keyPath` dosyasının içeriği).
- Kaydetme yeri `dialog.save` ile seçilir, varsayılan ad `teknoterm-yedek-YYYYMMDD.teknoterm.json`.

**Gizli bilgiler JS'e çıkmaz.** Bugün keyring'den okuyan bir arayüz komutu yok, öyle kalmalı. Şifreleme Rust'ta:
- `backup_export(path, payload: Value, secretIds: Vec<String>, includeKeyFiles: bool, passphrase: Option<String>)`:
  JS ayar/sunucu/snippet bölümünü hazırlar; Rust keyring'den gizli bilgileri ve istenirse anahtar dosyalarını okur,
  `{id: {secret, secretKind, keyFile?: {name, content}}}` haritasını Argon2id (crate `argon2`) ile türetilen anahtarla
  AES-256-GCM (crate `aes-gcm`, rastgele 96 bit nonce, `rand`/`getrandom`) şifreler, `secrets` alanına koyar, dosyayı
  atomik yazar (tmp + rename, `store_save` kalıbı). Gizli bilgi yoksa `secrets` alanı hiç yazılmaz.
- `backup_read(path) -> Value`: dosyayı okur, `format`/`version` denetler, `secrets` alanının **içeriğini döndürmeden**
  yalnız "şifreli gizli bilgi var" bayrağı ve sayısını döndürür (önizleme için).
- `backup_import_secrets(path, passphrase, idMap: HashMap<eski, yeni>) -> sayı`: çözer, keyring'e yazar; anahtar
  dosyalarını `app_data_dir/keys/<yeni-id>_<ad>` altına yazar (Windows'ta kullanıcı klasörü, ek ACL yok) ve yeni yolu
  döndürür. Yanlış parola: "Parola yanlış ya da dosya bozuk" (GCM doğrulaması başarısız), hiçbir şey yazılmaz.
- `known_hosts_list() / known_hosts_delete(key)`: Güvenlik bölümü ve yedekleme için (`ssh.rs` içindeki okuma
  mantığını yeniden kullan).
- Dosya yolları `dialog.save/open`'dan gelir; Rust tarafında ek olarak uzantı `.json` denetimi ve boyut sınırı
  (ör. 20 MB) uygulanır.

**İçe aktar akışı**: `dialog.open` → `backup_read` → önizleme penceresi:
- Dosyadaki bölümler ve sayılar (ör. "12 sunucu, 30 snippet, 8 parola (şifreli)"), her biri için onay kutusu.
- Sunucu/snippet çakışması (aynı `id`, yoksa aynı `name`+`host`+`user`): **Birleştir** (varsayılan: aynı kayıt
  güncellenir, yeniler eklenir) / **Değiştir** (mevcut liste silinip dosyadaki konur, ayrı kırmızı onay ister).
- Şifreli gizli bilgi varsa parola alanı; parola girilmezse sunucular parolasız gelir (uyarı ile).
- Ayarlar içe aktarılırsa anında uygulanır; dil değişirse sayfa yeniden çizilir.
- Bilinmeyen `version` > 1: "Bu yedek daha yeni bir TeknoTerm sürümüne ait" hatası, içe aktarma yok.
- Gelen her `Host` alanı doğrulanır (port 1–65535, `auth` "password"|"key", string uzunluk sınırları); geçersiz kayıt
  atlanır ve sayısı raporlanır. Dosya içeriği veridir, komut olarak çalıştırılmaz.

## Riskler / açık sorular
- **Gizli bilgi dışa aktarımı** en riskli kısım: parola zayıfsa dosya kaba kuvvete açık. Argon2id (m=64 MB, t=3) ve
  en az 8 karakter; arayüz parolasız gizli bilgi dışa aktarmaya izin vermez. Bu aşama **incelemeye** gider.
- i18n tüm bileşenlere dokunur; aşama 1 ile çakışmasın diye **sıralı** yapılır. Çeviri sırasında metin anlamı
  değiştirilmez; yalnız taşıma.
- Arayüz ölçeği `zoom` ile yapılırsa xterm ölçüleri bozulabilir: önce `<html>` `font-size` + rem dener, olmazsa bu
  ayar düşülür (rapora yaz).
- Özel yazı tipi sistemde yoksa xterm sessizce varsayılana döner; önizleme bunu gösterir, ek kontrol gerekmez.
- Kullanıcı kararı gerektiren açık soru yok; aşağıdaki varsayılanlarla ilerlenir: yenileme varsayılanı 3 sn
  (bugün oturumda 5 sn, Dashboard'da 3 sn — tek değere iniyor), içe aktarma varsayılanı "Birleştir".

## İş listesi (sıralı, hepsi BatuPC; her aşama ayrı dal, kendi testinden sonra `main`'e merge)

### Aşama 1 — Ayarlar altyapısı ve sayfası (TR)
- `settings.ts`, `Settings` tipi, göç; üst çubukta dişli düğme (Dashboard düğmesinin yanı, aynı `btn-s` stili, etkin
  sekmede amber kenar), tek Ayarlar sekmesi; Genel (dil seçici görünür ama aşama 2'ye kadar yalnız kaydeder),
  Görünüm, Terminal (canlı + önizleme), Bağlantı (yenileme süresi `SessionView` ve Dashboard'a bağlı), Dosyalar,
  Güvenlik (known_hosts listele/sil, parolaları temizle), Hakkında. Komut paleti girişi ve `Ctrl+,`.
- Bitti ölçütü: her ayar değişince açık terminale/arayüze anında uygulanır ve yeniden açılışta korunur; "Varsayılana
  döndür" çalışır; snippet sekmesi davranışı bozulmamış.
- Doğrulama: `npm run build`, `cargo check` (src-tauri), `npm run tauri dev` ile elle: yazı boyutu 13→18 açık oturumda
  değişir, yenileme 1 sn'de başlık kaynakları saniyede güncellenir, known_hosts kaydı silinince ilk bağlantıda yeniden
  sorulmadan kaydedilir. Ekran görüntüsü rapora eklenir.
- İnceleme: yok.

### Aşama 2 — Türkçe / İngilizce
- `i18n.ts`, tüm bileşenlerdeki görünen metinler `t()`'ye taşınır (menüler, ipuçları, toast'lar, diyaloglar, palet);
  dil değişince yeniden başlatmadan uygulanır. `docs/MIMARI.md`'ye "metin ekleme kuralı" yazılır.
- Bitti ölçütü: English seçiliyken arayüzde Türkçe metin kalmaz (Rust hata mesajları hariç, bilinen kısıt);
  `grep` ile `src/components` altında JSX içinde Türkçe karakterli düz metin kalmadığı gösterilir.
- Doğrulama: `npm run build` (anahtar tipleri derlemede denetlenir), elle iki dilde ana ekran, sunucu formu, SFTP,
  snippet, dashboard, ayarlar ekran görüntüsü.
- İnceleme: yok.

### Aşama 3 — Yedekleme: dışa/içe aktarma
- Yukarıdaki dosya biçimi, Rust `backup_export` / `backup_read` / `backup_import_secrets`, dışa/içe aktarma pencereleri,
  önizleme, birleştir/değiştir. Sürüm 0.4.0 (package.json, Cargo.toml, tauri.conf.json); **tag yok** (istenmedi).
- Bitti ölçütü: (a) yalnız ayarlar, (b) ayarlar+sunucular parolasız, (c) her şey parolalı+anahtar dosyası dışa
  aktarılıp temiz bir profile içe aktarılınca bağlantılar parola sormadan açılır; yanlış parolada hiçbir şey yazılmaz;
  dosyada parolalar düz metin olarak görünmez.
- Doğrulama: `cargo test` ile şifrele/çöz gidiş-dönüş ve yanlış parola birim testi; `npm run build`; elle (a)(b)(c);
  `findstr` ile dışa aktarılan dosyada bilinen test parolasının geçmediği gösterilir.
- İnceleme: **var** (gizli bilgi / güvenlik) → merge ve rapordan sonra `in_review`.

Her aşamada: `docs/DEGISIKLIKLER.md` girişi, `docs/MIMARI.md` (Ayarlar, i18n, Yedekleme bölümleri), README'de kısa
"Ayarlar" maddesi.
