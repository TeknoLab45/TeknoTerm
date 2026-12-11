# Sunucu ekle/düzenle penceresi ve form denetimleri planı

Issue: TEK-778 · Hazırlayan: Lead · Tarih: 2026-12-12 · Taban: `agent/tek-778-acik-tema` `949c0f6` · Uygulayan: BatuPC

## Amaç ve kapsam
"Yeni SSH / SFTP Sunucusu" ve "Sunucuyu Düzenle" penceresi (`src/components/Modals.tsx` `HostForm`) uygulamanın
geri kalanıyla aynı kalitede görünsün ve daha kolay kullanılsın. Bunun için uygulamaya ait ortak form denetimleri
(onay kutusu, radyo/segment, anahtar (switch), açılır liste, alan) yazılır ve **uygulamadaki tüm yerel denetimler**
bunlarla değiştirilir (kullanıcının "checkboxlar vs." dediği kısım).

Kapsam dışı: sunucu kaydına yeni alanlar (renk, not, jump host, ortam değişkenleri), `~/.ssh/config` içe aktarma.

## 1. Mevcut durum (Lead incelemesi, açık ve koyu ekran görüntüsü alındı)

| # | Sorun | Yer | Etki |
|---|---|---|---|
| 1 | Kimlik doğrulama seçimi **yerel radyo düğmesi**: açık temada mavi (Windows rengi), koyu temada gri; tasarıma uymuyor | `Modals.tsx:38-39` | görsel |
| 2 | Uygulamanın diğer yerlerinde de yerel denetimler: "Hatırla" onay kutusu (`Modals.tsx:65`), İzinler tablosu (`PermsDialog.tsx:36`), Dashboard ve Snippet çalıştırma sunucu seçimi (`Dashboard.tsx:176`, `SnippetsPage.tsx:222`, `accent-amber-500` ile yarım çözüm), `<select>` (`Dashboard.tsx:153`, `SnippetsPage.tsx:232`) | çeşitli | görsel, tutarsız |
| 3 | Grup alanı `<datalist>`: WebView2'nin yerel öneri listesi açılıyor, tasarıma uymuyor, mevcut grupları göstermiyor | `Modals.tsx:34-35` | görsel + kullanım |
| 4 | Placeholder ile değer ayırt edilemiyor (koyu temada "hetzner-db-01" ve `C:\Users\...` dolu gibi görünüyor) | `.inp` placeholder rengi tanımsız | kullanım |
| 5 | Port alanında yerel sayı oklar (spinner) | `type="number"` | görsel |
| 6 | Doğrulama tarayıcı balonuyla (`required`): İngilizce/tarayıcı stili uyarı; port 0/70000 sessizce 22 oluyor | form | kullanım |
| 7 | Parola alanında göster/gizle yok; düzenlemede kayıtlı parola olup olmadığı belli değil, silinemiyor | `Modals.tsx:47-48` | kullanım |
| 8 | Uzun etiket satırı ("Anahtar parolası (isteğe bağlı) — Windows Kimlik Bilgileri Yöneticisi'nde saklanır") iki satıra kırılıyor | `Modals.tsx:47` | görsel |
| 9 | Alanların gruplandırılması yok (bağlantı / kimlik / düzen karışık); açılışta odak yok | form | kullanım |
| 10 | Tek buton "Kaydet"; tasarımda "Kaydet ve Bağlan" vardı | `Modals.tsx:51` | kullanım |
| 11 | **Hata:** parola ile kayıtlı sunucu "SSH anahtarı"na çevrilip parola alanı boş bırakılırsa, eski parola keyring'de kalır ve **anahtar parolası olarak** kullanılır (`ssh.rs` `secret_get(&host.id)` iki durumda da aynı kayıt). Anahtar şifresizse sorun yok, şifreliyse "Anahtar okunamadı" hatası; tersi yönde de eski anahtar parolası sunucu parolası olarak gönderilir | `App.tsx` `saveHost`, `ssh.rs` | hata |
| 12 | Anahtar yolu metin kutusu + "Seç": seçilen dosyanın adı/türü gösterilmiyor | `Modals.tsx:41-46` | kullanım |

## 2. Hedef tasarım

Pencere `md` (max-w-md → **max-w-lg**), başlıkta sunucu ikonu + başlık + gri alt yazı ("SSH ve SFTP bağlantısı").
Gövde üç bölüm; bölüm başlıkları küçük büyük harf (`text-[10px] uppercase tracking-wider text-slate-500`, sidebar grup
başlığıyla aynı stil):

```
BAĞLANTI
  Sunucu adresi *            Port
  [ root@hetzner.example.com:22   ] [ 22  ]   ← "user@host:port" yapıştırılırsa alanlara bölünür
  Kullanıcı *
  [ root ]

KİMLİK DOĞRULAMA
  [ 🔑 Parola | 🗝 SSH anahtarı ]              ← segment denetimi (radyo yerine)
  Parola                                         (Parola seçiliyken)
  [ ••••••••            👁 ]   "Kayıtlı" rozeti + "Kaldır" (düzenlemede, kayıt varsa)
  ( ● ) Parolayı Windows Kimlik Bilgileri'nde sakla       ← switch; kapalıysa her bağlantıda sorulur
  -- ya da --
  Anahtar dosyası *                              (SSH anahtarı seçiliyken)
  [ 📄 id_ed25519   C:\Users\...\.ssh\   ][Gözat]
  Anahtar parolası (varsa)
  [ ••••••          👁 ]

DÜZEN
  Görünen ad                 Grup
  [ hetzner-db-01 ]          [ HOME            ▾ ]  ← kendi combobox'ımız: mevcut gruplar + "Yeni grup: <yazılan>"

------------------------------------------------------------------
 [Bağlantıyı test et]                    [İptal] [Kaydet] [Kaydet ve bağlan]
```

Kurallar:
- **Alan sırası:** adres ilk alan ve açılışta odakta. Görünen ad boş bırakılırsa adresten doldurulur (placeholder olarak
  canlı gösterilir: "hetzner.example.com"). Kullanıcı varsayılanı `root` kalır.
- **Zorunlu alanlar** etikette küçük amber `*`; hata metni alanın altında `text-danger text-[11px]`, alan kenarlığı
  `border-danger`. Form `noValidate`; doğrulama bizim: adres boş olamaz ve boşluk içeremez; port 1–65535 tam sayı;
  kullanıcı boş olamaz; anahtar seçiliyse dosya yolu boş olamaz. İlk hatalı alana odak.
- **Port:** `type="text" inputMode="numeric"`, yalnız rakam, spinner yok, genişlik ~5rem.
- **Yardım metinleri** uzun etiket yerine alanın altında tek satır gri (`text-[11px] text-slate-500`).
- **Placeholder:** `.inp::placeholder` = `text-slate-600` (iki temada), değerden açıkça soluk; örnek değerler
  "örn." ile başlar.
- **Butonlar:** birincil "Kaydet ve bağlan" (amber dolgu), ikincil "Kaydet" (kenarlıklı), "İptal" metin butonu.
  Düzenlemede birincil "Kaydet"; sekmesi açıksa "Kaydet ve yeniden bağlan" seçeneği yok (kapsam dışı).
  Enter = birincil, Esc = iptal (Modal zaten).
- **Bağlantıyı test et (öneri, küçük Rust işi):** yeni komut `ssh_test(host, secret) -> { ok, message, authMethods? }`:
  bağlan + kimlik doğrula + hemen kapat, oturum kaydetmez. Sonuç butonun yanında satır içi: yeşil "Bağlandı (54 ms)" ya
  da kırmızı kısa hata. Mevcut `ssh_connect` mantığı ortak bir fonksiyona alınır (PTY/kanal açmadan). Test sırasında
  buton spinner, form kilitli değil. Sunucu anahtarı ilk kez görülüyorsa TOFU kaydı **yapılmaz**
  (test kalıcı iz bırakmaz) — gerekirse `Client`'a `record: bool` bayrağı.
- **Gizli bilgi kuralı (madde 11'in düzeltmesi):** keyring kaydı türüyle birlikte tutulur. En basit yol: `Host`'a
  `secretKind?: "password" | "passphrase"` alanı. Kaydederken auth türü değiştiyse ve yeni gizli bilgi yazılmadıysa
  eski kayıt **silinir** (`secretDelete`) ve kullanıcı bilgilendirilir (alt satırda "Önceki parola silinecek").
  "Sakla" anahtarı kapalıysa da kayıt silinir; bağlanırken mevcut `PasswordPrompt` sorar.
  Düzenlemede "Kayıtlı" rozeti için `secretHas(id)` açılışta okunur.

## 3. Ortak form denetimleri (`src/components/form/`)

Hepsi klavye ile kullanılabilir (Tab, Space/Enter, ok tuşları), `focus-visible` halkası amber, açık ve koyu temada
renk belirteçleriyle (`PLAN_ACIK_TEMA.md` bölüm 2.1) çalışır, pasif hali `opacity-50 cursor-not-allowed`.

| Bileşen | Görünüm | Kullanıldığı yerler |
|---|---|---|
| `Checkbox` | 14px kare, `rounded-[4px]`, kenarlık `obsidian-600`; işaretli: `bg-amberwarm-500` + koyu tik ikonu; `indeterminate` (eksi) desteği. Altında gerçek `<input type="checkbox" class="sr-only peer">` (erişilebilirlik ve form davranışı korunur) | PasswordPrompt "Hatırla", PermsDialog, Dashboard ve Snippet sunucu seçimi ("Tümünü seç" için indeterminate) |
| `Switch` | 28×16 ray, 12px top; açık: amber ray; animasyonlu kayma | Sunucu formu "Parolayı sakla", ileride ayarlar |
| `Segmented` | Telemetri şeridindeki görünüm seçiciyle aynı stil (o zaten var; ortak bileşene çıkarılır), ikon + metin, ok tuşlarıyla geçiş, `role="radiogroup"` | Sunucu formu auth, Dashboard görünüm seçici, SessionView görünüm seçici |
| `Select` | `.inp` görünümünde düğme + kendi açılır listemiz (ContextMenu stilinde: `bg-obsidian-800`, `shadow-pop`), seçili öğede tik, ↑↓ Enter Esc, pencere kenarında yukarı açılır | Dashboard yenileme aralığı, Snippet zaman aşımı |
| `Combobox` | `Select` + yazılabilir; liste yazılana göre süzülür; eşleşme yoksa en altta "+ Yeni grup: <metin>" | Sunucu formu Grup |
| `Field` | etiket + zorunlu `*` + alan + yardım/hata satırı; `htmlFor` bağlı | Sunucu formu, PasswordPrompt, PromptDialog |
| `PasswordInput` | `.inp` + sağda göz ikonu (göster/gizle), Caps Lock açıksa küçük uyarı | Sunucu formu, PasswordPrompt |

İkonlar: kullanıcı tabler-icons'a geçişi istedi (aynı dalda BatuPC işi). Bu iş o geçişten sonra yapılıyorsa tabler,
değilse mevcut lucide kullanılır; ikon seçimi tek yerde (`src/components/icons.ts` varsa) yapılır.

Bitti: `grep -rnE 'type="(checkbox|radio)"|<select|<datalist' src` yalnız `form/` içindeki gizli (`sr-only`) inputları gösterir.

## 4. İş listesi (BatuPC, dal `agent/tek-778-sunucu-formu`, `agent/tek-778-acik-tema`'nın en son halinden)

1. **F1 Ortak denetimler** (`form/` klasörü, bölüm 3). Önce bunlar; diğer işler bunlara bağlı.
2. **F2 Yerel denetimlerin değişimi:** PasswordPrompt, PermsDialog, Dashboard, SnippetsPage, SessionView/Dashboard
   görünüm seçicileri `Segmented`'e. `.inp::placeholder` rengi. Bitti: bölüm 3'teki grep.
3. **F3 HostForm yeniden tasarımı** (bölüm 2): bölümler, alan sırası, `user@host:port` ayrıştırma, doğrulama,
   port alanı, `PasswordInput`, `Switch`, `Combobox`, anahtar dosyası gösterimi, butonlar ve "Kaydet ve bağlan"
   (`App.tsx`: `saveHost` sonrası `connect(h)`).
4. **F4 Gizli bilgi düzeltmesi** (madde 11): `secretKind`, auth değişince/"sakla" kapalıyken eski kaydın silinmesi,
   düzenlemede "Kayıtlı" rozeti ve "Kaldır". Eski kayıtlar için geriye uyum: `secretKind` yoksa `auth`'tan türetilir.
5. **F5 Bağlantıyı test et** (öneri; Rust `ssh_test`). Süre kısıtlıysa en sona; yapılmazsa raporda belirt.
6. **F6 Doküman:** `docs/MIMARI.md` (form bileşenleri, `ssh_test`, gizli bilgi kuralı), `docs/DEGISIKLIKLER.md`,
   `docs/README.md` indeksine bu plan.

## 5. Doğrulama
- `npm run build`; F5 yapıldıysa `cargo check`.
- Açık ve koyu temada ekran görüntüsü: yeni sunucu (parola), yeni sunucu (anahtar), düzenleme (kayıtlı parola rozeti),
  doğrulama hataları görünür halde, Grup combobox açık, PermsDialog, Dashboard sunucu seçimi. Issue yorumuna ekle.
- Elle: yalnız klavye ile formu doldurup kaydetme (Tab sırası mantıklı); `root@1.2.3.4:2222` yapıştırma; port `0`
  ve `abc` hatası; parola→anahtar geçişinde eski parolanın silindiği (`secret_has` false); "Kaydet ve bağlan".
- Gerçek sunucu testi kullanıcıda; raporda neyin denendiği açık yazılır.

## 6. Riskler
- `sr-only` gizli input + özel görünüm yaklaşımında tıklama alanı etiketin tamamı olmalı (`<label>` sarmalayıcı).
- `Select`/`Combobox` açılır listesi modal içinde kesilmesin: modal gövdesi `overflow-y-auto`; liste `fixed`
  konumlandırılır (ContextMenu'deki konum hesabı yeniden kullanılır).
- F4 kayıt şeması değişikliği: `store.json`'a yeni alan; eski dosyalar sorunsuz okunmalı (alan isteğe bağlı).

## 7. Merge
Kullanıcı bu iş için merge/tag istemedi. Dal push edilir, `main`'e merge edilmez.
