# Proje özeti ve kararlar

Kaynak: TEK-778 konuşması (Server Manager App planlama). Bu dosya o konuşmanın kalıcı özetidir; kod ayrıntısı için `MIMARI.md`, özellik listesi için `OZELLIKLER.md`.

## Amaç
Kullanıcı Gemini'ye yaptırdığı bir SSH/SFTP istemcisi tasarımını (NexusTerm, `design/nexusterm-referans.html`) beğendi ve bunun Windows'ta çalışan hafif, hızlı bir program olarak kodlanmasını istedi (C#, Rust ya da daha hafif bir yol). İlk hedef kullanıcı kendisi ve ekip; isteyen de kullanabilir (beta, açık kaynak).

## Teknoloji kararı
- **Seçilen: Rust + Tauri 2 (arka uç) + React + TypeScript + Tailwind + Vite (arayüz) + xterm.js (terminal).**
- Gerekçe:
  - Gemini'nin HTML/CSS tasarımı arayüze neredeyse aynen taşınır; "hoşuma gitti" kısmı korunur.
  - Ağır iş (SSH, SFTP, vault) Rust'ta (`russh`, `russh-sftp`); WebView2 Windows 10/11'de hazır olduğundan ayrı çalışma zamanı gerekmez.
  - Boşta ~40-80 MB RAM, kurulum dosyası ~2,6 MB.
  - "Rust + Tauri" ile "React + Tailwind" alternatif değil, katman farkıdır (kullanıcının sorusu): arayüz React + Tailwind, arka uç Rust.
- Elenenler:
  - C# WPF/WinUI (.NET 8 AOT, SSH.NET): olgun ama arayüzü baştan XAML ile yazmak gerekir; Rust öğrenme eğrisi sorun olursa ikinci seçenek.
  - Saf Rust arayüz (egui/Slint): en hafif, ama xterm düzeyinde terminal yazmak çok büyük iş.

## Verilen kararlar (kullanıcı)
| Konu | Karar |
|---|---|
| Ad | **TeknoTerm** (alternatifler: Kabuk, Burrow, SSHade, Portkey; "NexusTerm" başkasınca kullanılıyor olabileceği için elendi) |
| Repo | `TeknoLab45/TeknoTerm`. Kullanıcı public istedi; repo şu an **public** (`gh repo view` ile doğrulandı). Multica proje açıklamasında "private" yazıyor, bu eski/yanlış bir not. Repoya gizli bilgi girmez |
| Yayın | Beta / pre-release; ilk kullanıcılar biz |
| Varsayılan dal | `main`; ajanlar kendi `agent/...` dalında çalışır |
| Snippet | İlk sürümde var |
| SFTP sürükle-bırak, tunnel | Başta şart değil; sürükle-bırak yükleme sonradan eklendi, **tunnel yapılmadı** |
| Tasarım | Verilen HTML iyi; geliştirme eklemeye izin var |
| Release | `v*` tag'i atılınca GitHub Actions Windows için derler ve kurulum dosyasını Release'e asset olarak ekler |
| Parola saklama | Windows Kimlik Bilgileri Yöneticisi (`keyring`); ana parolalı vault yapılmadı |
| Sürüm numarası | 0.1.0 iskelet, 0.2.0 arayüz planı, 0.2.1 parola girişi, 0.3.0 büyük özellik sürümü, 0.3.1 kurulum |
| Kurulum | Tek dosya NSIS, yönetici izni yok, Türkçe, MSI kaldırıldı (bkz. `PLAN_KURULUM.md`) |
| Dev ortamı | Kullanıcının laptopunda `C:\dev\TeknoTerm`, `dev.bat` ile tek tık `tauri dev` |

## Süreç ve roller
- Kod işleri Coder'da, plan ve tasarım karşılaştırması Lead'de; BatuPC kullanıcının laptopunda derleme/deneme ve dev ortamı; GLMHomePi, KimiK3HomePi küçük arayüz işlerinde.
- Planlar `docs/PLAN_*.md` dosyalarında: v0.2 arayüz (Lead), açık tema (Lead), sunucu formu (Lead), kurulum (Lead).
- Merge ve tag izni her seferinde kullanıcının sözüyle verildi ("main e merge et", "tag çıkart"); izin verilmeyen işler dalda bekletilir.

## Zaman çizelgesi
| Sürüm / olay | Özet |
|---|---|
| v0.1.0 | Tauri iskeleti, SSH terminal, SFTP, snippet, Ctrl+K, telemetri, CI ve release workflow'ları |
| v0.2.0 | Kullanıcı geri bildirimi + tasarım karşılaştırması: sağ tık menüleri, sekme menüsü, görünüm seçici, SFTP hızlandırma ve menüleri, izinler, canlı yenileme |
| v0.2.1 | Parola girişi için keyboard-interactive yedeği ve ayrıntılı hata mesajları |
| Arada (main'de, v0.3.0 içinde) | Dashboard, Snippetler sayfası + toplu çalıştırma, açık/koyu/sistem tema, Tabler ikonları, sunucu formu, `ssh_test`, tıklanabilir bağlantılar, sekme sürükle/sabitle, kenar çubuğu düğmesi, dar pencere başlığı |
| v0.3.0 | Yukarıdakilerin toplu sürümü |
| (v0.3.0 sonrası) | Sunucu bilgi kartı (adres rozetine tıklayınca) |
| v0.3.1 | Kurulum: tek NSIS `.exe`, kullanıcı başına, Türkçe, markalı görseller |

## Kullanıcı isteklerinin kısa dökümü
Ayrıntılı davranış `OZELLIKLER.md` içindedir. Konuşmadaki başlıca istekler: açık sekmeye geçme, sağ tık menüleri (sunucu, sekme, dosya, terminal), tarayıcı varsayılan menüsünün kapatılması, yol yazarak gitme, yükleniyor katmanı, gerçek bağlantı durumu noktası, canlı kaynak bilgisi, 3 görünüm modu, snippet'ler (çok satırlı, bash renkli editör, toplu çalıştırma, hızlı çubuk + iki tık onayı), dashboard (kart/liste/kompakt), açık tema, sunucu formu, WAN IP ve sunucu bilgi kartı, Ctrl+C/V davranışı, tıklanabilir URL, tabler ikonları, sekme sürükle/sabitle/orta tuşla kapat, sol çubuk gizle/göster, pencere minimum boyutu, sade kurulum.

## Konuşmadan çıkan teknik bulgular
- **Parola girişi sorunu (v0.2.1):** terminalden `ssh root@teknoserver` çalışıyor, uygulama girmiyordu. TeknoServer'da fail2ban yok; OpenSSH 10 `PerSourcePenalties` korumasıyla art arda başarısız bağlantı kısa süre düşürülüyor (en çok ~10 dk). Günlükte uygulama parolayı göndermeden bağlantıyı kapatıyordu. keyboard-interactive yedeği ve ayrıntılı hata mesajları eklendi; **kök neden kesinleşmedi**. Kullanıcıdan v0.2.1 ile deneme sonucu beklendi (sonuç konuşmada yok).
- **Vite EBUSY çökmesi:** `tauri dev` ilk derlemede `src-tauri/target` altındaki kilitli `.exe` dosyalarını Vite izlemeye çalışınca çöküyordu. `vite.config.ts` içinde `server.watch.ignored: ["**/src-tauri/**"]` ile giderildi.
- **GitHub derleme süresi:** windows-latest ~9-10 dk, kullanıcının laptopu (Ryzen 7 4800H) sıfırdan ~5 dk, artımlı ~3 dk. Nedeni release profilinde `lto = true` + `codegen-units = 1` ve cache'in tag'ler arası tam tutmaması. Seçenekler (laptopta elle release, `lto = "thin"`, self-hosted runner) sunuldu; **kullanıcı seçim yapmadı**, hiçbiri uygulanmadı. Public repoda self-hosted runner önerilmedi.
- **GitHub Actions limitleri:** public repoda standart runner ücretsiz ve dakika kotasız; private repoda ayda 2000 dk ve Windows dakikası 2 kat sayılır.
- **Windows Terminal gömme sorusu:** Windows Terminal başka uygulamaya gömülemez. Alternatif: Rust'ta ConPTY (`portable-pty`) ile "Yerel terminal" sekmesi. Yapılmadı, ayrı iş olarak önerildi.
- **Başka projenin karışması:** QwenCoderHomePi bir ara Ön Muhasebe projesi için setup görselleri üretti; yanlıştı, yok sayıldı. Doğru iş TeknoTerm için 2-3 kurulum ekranı fikri olarak yeniden verildi; Qwen'in `setup-screen-1..3.html` dosyaları issue'ya eklendi, repoya girmedi.
