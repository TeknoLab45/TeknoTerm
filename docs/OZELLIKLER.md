# Özellik listesi (v0.3.1)

Durum: **Var** = main'de (v0.3.1), **Yok** = yapılmadı. Gerçek pencerede/sunucuda elle doğrulama durumu için "Doğrulama notları" bölümüne bak.

## Kurulum (v0.6.0)
- Tek tıkla kurucu (`setup.exe`): ilk kurulum, güncelleme, yeniden kurma (onar), sürüm düşürme uyarısı ve "TeknoTerm açık" durumlarını tanır; masaüstü kısayolu ve otomatik başlatma seçenekleri; ilk kurulumda klasör seçimi (güncellemede kilitli). TR/EN, çevrimdışı çalışır, yönetici izni istemez. `/S` sessiz, `/P` yalnız ilerleme (uygulama içi güncelleme bunu kullanır). Ayrıntı: MIMARI.md "Paketleme".

## Pencere ve genel arayüz
- Üst başlık: uygulama adı + **sürüm rozeti** (`v0.6.5`, `getVersion()`; "beta" kalktı). Sürüm rozetine tıklanınca güncelleme denetlenir (rozetin içinde animasyonlu yükleyici döner, ardından 1,5 sn "güncelsiniz" ya da hata simgesi; v0.6.10, TEK-825). Açılışta bir kez sessiz güncelleme denetimi yapılır (hata yutulur, ayar kapatılabilir); yeni sürüm varsa rozetin yanında kehribar güncelleme rozeti çıkar, tıklayınca Ayarlar sekmesi **Güncelleme** bölümü seçili açılır (sonuç yeniden sorulmadan görünür), sol sunucu listesini gizle/göster düğmesi (durum hatırlanır), ortada arama kutusu (Ctrl+K komut paleti, 28 px, yuvarlak), sağda sırayla **Dashboard (ev) → Tema (güneş/ay) → Snippetler** düğmeleri (üçü aynı boyda).
- Pencere minimum boyutu **1100 × 620** (`tauri.conf.json`).
- Tabler ikonları (`@tabler/icons-react`, tek dosyadan `src/lib/icons.ts`). Tailscale ikonu olmadığından TS rozeti yazıdır.
- Uygulamaya ait tooltip ve bildirim (sağ altta ikonlu kart); tarayıcı yerel tooltip'i kullanılmaz.
- Tarayıcı sağ tık menüsü kapalı (input/textarea hariç); üretimde F5/Ctrl+R/P/S/U engelli. Tüm modallarda Tab odağı pencere içinde döner; Esc yalnız üstteki katmanı kapatır; input'ta basılıp dışarıda bırakmak modalı kapatmaz.
- Onay/girdi pencereleri uygulama stilinde (`confirm`/`prompt` yok).

## Tema
- Koyu / Açık / Sistem. Düğme tek tıkla Koyu↔Açık; sağ tık menüsünde üç seçenek; palette "Tema: ..." komutları. Seçim `localStorage`'da; açılışta yanıp sönme yok.
- Açık temada metin renkleri beyaz zeminde en az 4.5:1. Terminal için ayrı 16 renk xterm şeması. Ayrıntı: `PLAN_ACIK_TEMA.md`, `MIMARI.md` "Tema".
- **Arka plan efektleri** (Ayarlar > Görünüm, varsayılan açık): boş ekran, ana alan, kenar çubukları, başlık ve modallarda hafif "kehribar sis" geçişleri; boş ekran ve ana alanda ince ızgara çizgileri, boş ekranda nokta deseni; boş ekranda yavaş süzülen ışık ("Animasyonları azalt" ile durur). Terminal, SFTP, editör ve inputlar düz.

## Sunucu listesi (sol çubuk)
- **Yerel terminal** (v0.6.5): arama kutusunun altında, grupların üstünde sabit satır (monitör ikonu, "Bu bilgisayar • PowerShell"). Ekle/sil/düzenle yok, aramadan etkilenmez, sunucu yokken de görünür. Tık: açık yerel sekmeye geç ya da yeni aç; sağ tık: Bağlan/Sekmeye geç, Yeni sekmede aç. Çoklu sekme serbest; "+" seçicisinin ve Ctrl+K paletinin başında "Yerel terminal" girdisi var. Yerel sekme yalnız terminaldir (telemetri, SFTP, hızlı çubuk, snippet çalıştırma yok). Kabuk Ayarlar > Terminal > "Yerel kabuk" (Otomatik / PowerShell / PowerShell 7 / cmd).
- Gruplar, arama, grup adedi. Seçili sunucu amber, bağlıysa ping ve CPU %.
- Tıklayınca açık sekme varsa ona geçer, yoksa yeni sekme açar (çift tık bağlantısı yok).
- Durum noktası gerçek: bağlı yeşil, bağlanıyor amber, hata kırmızı, kapalı gri.
- Sağ tık: Bağlan, Yeni sekmede aç, Yeniden bağlan, Düzenle, Kopyala, Sil (onaylı).
- Sunucu ekle/düzenle penceresi: Bağlantı / Kimlik doğrulama / Düzen bölümleri, adres ilk alan ve odaklı, `user@host:port` yapıştırınca bölünür, Türkçe alan altı hatalar (port 1-65535), parola/anahtar segment seçici, "Parolayı sakla", düzenlemede "Kayıtlı parola" rozeti ve "Kaldır", grup combobox'ı, **Kaydet / Kaydet ve bağlan / Bağlantıyı test et** (`ssh_test`, hiçbir şey kaydetmez).
- Uygulamaya ait form denetimleri: Checkbox, Switch, Segmented, Select, Combobox, Field, PasswordInput (göz ikonu, Caps Lock uyarısı).

## Sekmeler
- `+` düğmesi altında arama kutulu sunucu listesi; **zaten açık sunucular pasif** ("Zaten açık"). Ctrl+K paleti ayrı ve aynı kalır.
- Sürükle-bırak ile sıralama, **tüm sekmeler sabitlenebilir** (sağ tık > Sabitle; sabitliler en solda, iğne simgesi, orta tuşla kapanmaz, "kapat" toplu işlemleri onları atlar).
- Orta tuş (tekerlek) sekmeyi kapatır.
- Sekme sağ tık menüsü: Yeniden bağlan, Çoğalt, Kapat, Diğerlerini kapat, Sağdakileri kapat, Tümünü kapat, Sabitle.
- Sıra ve sabit bilgisi yalnız çalışma süresince tutulur (uygulama kapanınca sekmeler de kapanır).

## Oturum (sunucu sekmesi)
- Üst başlık: durum noktası olmayan `user@adres:port` düğmesi + OS rozeti. Düğmeye tıklayınca **sunucu bilgi kartı** açılır: sunucu adı/hostname/durum; Bağlantı (adres, port, kullanıcı, kimlik doğrulama, grup); Ağ (genel/WAN IP, Tailscale IP, yerel IP; yoksa satır gizli); Sistem (OS, çekirdek, mimari, uptime, yük, gecikme); değer üzerine gelince kopyala ikonu; "user@adres kopyala".
- WAN IP, bağlantı başına bir kez sunucuda `curl https://api.ipify.org` (yoksa `wget`) ile bulunur; domain/Tailscale adıyla eklenmiş sunucuda da gerçek çıkış IP'sini verir. Sunucu internete çıkamıyor ya da curl/wget yoksa gösterilmez. Tailscale IP `tailscale ip -4` ile.
- Kaynak hücreleri CPU / RAM / Disk: ad ve metin üstte, altında yüzde çubuğu (%65 üstü amber, %85 üstü kırmızı); Ping ayrı. Yenile (⟳) düğmesi.
- Telemetri aktif ve bağlı sekmede **5 sn**'de bir; sekme/sidebar tıklamasında anında yenilenir.
- Görünüm seçici: **Terminal + Dosyalar / Terminal / Dosyalar** (hatırlanır, Ctrl+B terminal dışındayken).
- Dar pencerede (başlık < 760 px) başlık tek sütun/iki satır: üstte rozetler (kırılmaz), altta kaynaklar ve denetimler; geniş pencerede iki sütun.
- "Bağlanılıyor" terminalin üstünde katman; hatada "Yeniden bağlan".

## Terminal
- xterm.js (tam PTY, yeniden boyutlandırma). Alt başlıkta `SSH • user@host`, `xterm-256color`, Temizle.
- Sağ tık menüsü: Kopyala, Yapıştır, Tümünü seç, Temizle. Seçili metinle Ctrl+C panoya kopyalar (^C göndermez), seçim yoksa komutu keser. Ctrl+V / Ctrl+Shift+V doğrudan yapıştırır. Kopyala/yapıştır sonrası seçim temizlenir.
- URL'ler altı çizili ve **sol tıkla** varsayılan tarayıcıda açılır (`open_url`, yalnız http/https). Üzerine sağ tık: "Bağlantıyı tarayıcıda aç", "Bağlantıyı kopyala".
- Altında **hızlı komut çubuğu** (snippet'te "hızlı çubukta göster" işaretliyse, en çok 8): ilk tık geri sayım çubuğunu başlatır (3 sn, %100→%0), süre dolmadan ikinci tık komutu çalıştırır.

## SFTP dosya paneli
- Listele, yükle (Gezgin'den sürükle-bırak dahil), indir, sil (onaylı), adlandır, yeni klasör/dosya, metin düzenle (`.bak` yedeği; 1 MB üstü açılmaz), İzinler penceresi (onay kutuları + 644 gibi sayısal değer, `sftp_chmod`).
- Dosya/klasör/boş alan sağ tık menüleri; F2, Delete, Enter kısayolları; yol çubuğuna tıklayınca ya da Ctrl+L ile yol yazıp gitme.
- Klasör değişiminde karartmalı yükleniyor katmanı; eski yanıt yeni listeyi ezmez. SFTP oturumu bağlantı başına bir kez açılıp yeniden kullanılır.
- Editör: salt okunur görüntüleme, Ctrl+S, kaydedilmemiş değişiklik uyarısı.

## Snippetler sayfası
- Tek "Snippetler" sekmesi (çoğaltılamaz, sabitlenebilir). Solda alt kenar çubuğu (arama, "+ Yeni", liste), sağda ad alanı + satır numaralı **renkli bash editörü** (kendi küçük renklendiricisi; karmaşık heredoc/iç içe `$(...)` tam doğru boyanmayabilir). Ctrl+S sayfanın her yerinde kaydeder (ad alanı dahil; başka sekmede ve diyalogda tetiklenmez), ad alanında Enter de kaydeder, Tab iki boşluk. "+ Yeni" dolu kehribar düğmedir.
- "+ Yeni" **taslak** açar (listede kesikli amber çerçeve, "YENİ · KAYDEDİLMEDİ"); kaydedilmeden listeye girmez; taslak doluyken geçişte onay sorulur.
- Silme penceresinde klavye (Tab) ile İptal/Sil seçilebilir.
- **Toplu çalıştır:** "Çalıştır (n)" açılır listesi (gruplara göre sunucular, arama, tümünü seç, seçim hatırlanır) + zaman aşımı (10/20/30/60/120 sn, varsayılan 30) + Başlat. Çok satırlı komutta ya da 3'ten fazla sunucuda onay sorulur (onayda script içeriği yok: script adı + sunucu listesi). Çalıştırınca sunucu seçimi temizlenir. Çıktısız kartta aç/kapa oku yok, "çıktı yok" yazar. Parolası/anahtarı kayıtlı olmayan sunucular atlanır (kartta nedeni yazar).
- **Sonuçlar paneli** (sekmelerden bağımsız): sunucu başına kart (durum, çıkış kodu, süre, canlı çıktı; son 500 000 karakter), tek tek daralt/kopyala/iptal (■), "Hepsini kopyala/iptal et/Temizle". Her sunucuya ayrı PTY'siz SSH bağlantısı (`ssh_run`); terminal sekmelerine dokunmaz. Etkileşimli komutlar (sudo parolası, top, vim) çalışmaz; iptal bağlantıyı keser, uzaktaki komut bazen arka planda bitebilir.

## Dashboard
- Üst başlıktaki ev düğmesi (tooltip "Dashboard"); sekme değildir: sekmeler üstte görünür (hiçbiri seçili değil), içerik alanında dashboard açılır. Başka sekmeye geçince kapanır.
- **Canlı izleme yalnız dashboard açıkken:** sunucu başına tek SSH bağlantısı, aralık 2/3/5/10/30 sn (varsayılan 3). Sayfadan çıkınca tüm izleme bağlantıları kapanır; bağlantı koparsa 5 sn sonra yeniden dener. Yalnız Linux (`/proc`).
- Sunucu seçimi (varsayılan hepsi, hatırlanır). Üst özet: çevrimiçi sayısı, ortalama CPU, toplam Download/Upload.
- Üç görünüm (hatırlanır): **Kartlar** (CPU/RAM/Disk/Download/Upload, yük, çekirdek, Uptime, son 60 örnek grafikleri), **Liste** (tablo), **Kompakt** (küçük karolar).

## Güvenlik
- İlk bağlantıda sunucu anahtarı kaydedilir (TOFU), değişirse reddedilir. Parolalar Windows Kimlik Bilgileri Yöneticisi'nde; repoya ve `store.json`'a girmez.
- `open_url` yalnız http/https kabul eder, kabuğa vermez.

## Yok / yapılmadı
- Tunnel (port yönlendirme), transfer ilerleme çubuğu, dolu klasörü komple silme, Tailscale ikonu/rozeti, otomatik güncelleme (yalnız denetim + tek tık kurulum var), kod imzalama, ana parolalı vault, açılışta sabit sekmeleri geri yükleme, macOS/Linux paketi.

## Kenar çubuğu sıralama (v0.6.6)
- Sunucu satırı ya da grup başlığı sürüklenir (5 px eşik); sunucu başka sunucunun önüne/arkasına ya da grup başlığına bırakılır (grubu değişir), grup başka grubun önüne/arkasına taşınır. Sürüklerken liste canlı yeniden sıralanır: diğer satırlar kayarak yer açar, imleci yarı saydam kopya izler, yeri kesik çerçeveli yer tutucudur; Esc ya da liste dışına bırakma iptal eder. Sıra `store.hosts` dizisidir, yeni alan yok; Dashboard, sekme seçici ve Snippets seçicisi aynı sırayı görür. Arama doluyken sürükleme kapalı. Kenar çubuğu aç/kapa 200 ms kayarak (kapalıyken odak girmez).

## Doğrulama notları
- v0.6.6 (TEK-814): sürükle-bırak, kenar çubuğu animasyonu, Ctrl+S kapsamı ve onay/çıktısız kart arayüzü gerçek pencerede ajanca elle denenmedi (WinVMAgent'ta etkileşimli ekran yok); `npm run build` ve yardımcıların birim denemesi geçti.
- v0.6.8 (TEK-819): canlı animasyonlu sürükleme ve düzenlenen sunucunun açık sekmeleri (yeniden bağlanma, toast) gerçek pencerede denenmedi; `npm run build` geçti.
- v0.6.5 (TEK-811): yerel terminal ve sürüm rozeti gerçek pencerede ajanca elle denenmedi (WinVMAgent'ta etkileşimli ekran yok). Rust tarafındaki ConPTY davranışı (yazma, boyutlandırma, `exit`, `kill`, artık süreç kalmaması) ayrı bir deneme programıyla Windows'ta doğrulandı; arayüz akışı ve release derlemede konsol penceresi yanıp sönmesi kullanıcıdan beklenir.
- Kodlama ajanlarının makinelerinde Rust bazen derlenemedi; doğrulama CI (`cargo check`) ve laptop (`cargo check`, `tauri build`) ile yapıldı. Ekran görüntüleri çoğunlukla Edge headless + taklit Tauri ile alındı.
- **Gerçek pencerede ve gerçek SSH ile ajanlarca denenmeyen**, kullanıcının denemesi beklenenler: `ssh_test`, "Kaydet ve bağlan", parola→anahtar geçişinde eski kaydın silinmesi, `sftp_chmod`, `ssh_run` toplu çalıştırma, dashboard canlı izleme, terminalde Ctrl+V/Ctrl+C ve seçim görünümü, link açma, SFTP klasör değişim hızı, görünüm modu değişince terminal boyutu, dar pencere başlığı.
