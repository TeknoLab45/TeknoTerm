# Tek tıkla kurucu: ölçümler ve test sonuçları (v0.6.0)

Issue: TEK-799 (ana: TEK-793) · Uygulayan: WinVMAgent · Tarih: 2026-12-12 · Makine: Proxmox üzerindeki Windows 10 IoT LTSC 2021 VM (GPU yok), kullanıcı `batu`, UAC'li standart oturum.
Plan: `PLAN_TEK_TIK_KURULUM.md`. Mimari: `MIMARI.md` "Paketleme".

## K0: v0.5.1 NSIS davranışı (gerçek ölçüm)
Kaynak: bu depodan derlenen v0.5.1 iç NSIS paketi (2,65 MB).

| Deneme | Sonuç |
|---|---|
| `/S` temiz makinede | Çıkış 0, ~1 sn. `%LOCALAPPDATA%\TeknoTerm\teknoterm.exe` (**küçük harf**) + `uninstall.exe`. Başlat menüsü kısayolu `Programs\TeknoTerm\TeknoTerm.lnk` **ve** masaüstü `TeknoTerm.lnk` oluşur. |
| `/S /NS` | Çıkış 0; **hiçbir kısayol** oluşmaz (Başlat menüsü + masaüstü ikisi de kapanır). |
| `/S`, `teknoterm.exe` silinmişken (onarım) | Çıkış 0; exe ve **iki kısayol geri gelir** (kullanıcının sildiği masaüstü kısayolu da). |
| `/S /D=C:\Users\batu\k0test dir` (boşluklu) | Çıkış 0; klasöre kurulur. `/D` tırnaksız, en sonda verilmeli. |
| `/S` (`/D`'siz) özel klasörde kurulu varken | Kayıttaki klasörü kullanır (varsayılana kurmaz). |
| `/S`, uygulama açıkken | Çıkış 0, ~1 sn; **uygulamayı kendisi kapatır** (süreç kalmadı) ve kurar. |
| Sessiz kaldırma (`uninstall.exe /S`) | Çıkış 0; klasör ve kısayollar gider; `%APPDATA%\dev.teknolab.teknoterm` kalır. |

Kayıt defteri (`HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\TeknoTerm`): `DisplayName`, `DisplayVersion` (ör. `0.5.1`), `InstallLocation` (**tırnaklı**), `UninstallString`, `Publisher`, `DisplayIcon`, `MainBinaryName`, `EstimatedSize` vb. Ek olarak `HKCU\Software\TeknoLAB\TeknoTerm` varsayılan değeri = klasör; **kaldırıcı bu anahtarı geride bırakır** (setup bu yüzden "kurulu" kararını yalnız Uninstall anahtarındaki `DisplayVersion` ile verir).

Kararlar: kısayol mantığı bu ölçümlere göre yazıldı: iç NSIS her zaman `/S` ile çalışır (`/NS` kullanılmaz), setup iç kurulumdan sonra kullanıcı seçmediyse masaüstü kısayolunu siler. Güncelleme/onarımda seçenek, o anki masaüstü kısayolu durumundan gelir (silinmiş kısayol geri gelmez).

## VM test listesi (plan 1-10)
Kurucu: `setup/target/release/teknoterm-setup.exe` (0.6.0, 5,93 MB), gömülü NSIS 0.6.0. Her tıklama gerçek fare olayıyla yapıldı, ekran görüntüleri aşağıdaki dosya adlarıyla issue yorumundadır.

| # | Senaryo | Sonuç |
|---|---|---|
| 1 | Temiz makine, çift tık → Hemen Kur | **GEÇTİ.** UAC istemi çıkmadı. Başlat menüsü + masaüstü kısayolu oluştu, kayıt `DisplayVersion 0.6.0`, otomatik başlatma uygulamayı açtı ve kurucu kendiliğinden kapandı. (`t1_fresh_tr`, `t1_busy_tr`) |
| 2 | Özel klasör | **GEÇTİ.** `C:\Program Files\...` "yönetici izni ister" uyarısıyla engellendi (`t2_dir_admin_en`); `C:\Users\batu\k2 test\TeknoTerm` kuruldu, `InstallLocation` ona işaret etti (`t2_dir_ok_en`, `t2_done_en`). Güncelleme aynı klasörü kullanır: v0.5.1 `C:\Users\batu\k0test dir`'de kuruluyken kurucu o klasörde güncelledi. |
| 3 | v0.5.1 kurulu → kurucuyu çalıştır | **GEÇTİ.** "Güncelleme hazır `0.5.1 → 0.6.0`", klasör kilitli (`t3_update_tr`, `t3_busy_tr`). `store.json` SHA-256 öncesi/sonrası aynı, `known_hosts.json` yerinde, Uninstall altında tek `TeknoTerm` kaydı, sürüm 0.6.0. Kimlik Bilgileri (Windows Credential Manager) hiçbir adımda kullanılmaz; bu VM'de uygulamada kayıtlı sunucu parolası olmadığından yalnız kod yolu denetimi yapıldı. |
| 4 | v0.5.1 güncelleyici yolu: `setup.exe /S` | **GEÇTİ.** Çıkış kodu 0, ~1,0 sn, sürüm 0.5.1 → 0.6.0, arayüz yok, UAC yok. v0.5.1'in `update.rs` betiği (`Start-Process -ArgumentList '/S' -Wait`) ile aynı çağrı biçimi. Gerçek yayınlanmış release gerekmediği için betik elle taklit edildi. |
| 5 | Onarım, `teknoterm.exe` silinmişken | **GEÇTİ.** "Zaten kurulu → Yeniden kur (onar)"; exe ve Başlat menüsü kısayolu geri geldi. Kullanıcı masaüstü kısayolunu silmişti: seçenek işaretsiz geldi ve geri **oluşturulmadı** (`t5_repair_en`). |
| 6 | Uygulama açıkken kurucu | **GEÇTİ.** Uyarı + "Kapat ve devam et" (`t6_running_tr`); `WM_CLOSE` 5 sn içinde uygulamayı kapatmadı, süreç sonlandırıldı (günlükte görünür), kurulum bitti, "TeknoTerm yeniden kuruldu" ekranı (`t6_done_tr`). |
| 7 | `/P` modu | **GEÇTİ.** Tıklamasız ilerleme penceresi, bitince uygulama açıldı, kurucu kendiliğinden kapandı, `%TEMP%\TeknoTerm-setup-ui` silindi (`t7_progress_mode_fresh`). Hem aynı sürüm (onarım) hem ilk kurulumda denendi. |
| 8 | Daha yeni sürüm kuruluyken eski kurucu | **GEÇTİ.** Kayıt `9.9.9` yapılarak simüle edildi (ayrıca daha yeni gerçek paket üretilmedi). "Daha yeni bir sürüm kurulu" uyarısı, ikincil düğme "Bu sürümü yine de kur" (`t8_downgrade_en`); iç NSIS sessiz modda sürüm düşürmeyi engellemedi, kayıt 0.6.0'a döndü. |
| 9 | Kaldır, sonra yeniden kur | **KISMEN.** Windows Ayarlar penceresi yerine aynı kaldırıcı sessiz çalıştırıldı (`uninstall.exe /S`): klasör ve kısayollar gitti, `%APPDATA%\dev.teknolab.teknoterm\store.json` kaldı (aynı SHA-256); sonra kurucu temiz kurulum yaptı. GUI kaldırıcı (silme onay kutusu) elle denenmedi; planda kapsam dışı. |
| 10 | Boyut, süre, Defender | Boyut **5,93 MB** (setup ~3,3 MB + 2,65 MB yük). Kurulum: iç NSIS ~0,3-0,5 sn, `/S` uçtan uca ~1,0 sn; arayüz ilerleme ekranını en az ~1,2 sn gösterir. **Defender denenemedi:** bu VM'de Microsoft Defender hizmeti kapalı (`Get-MpComputerStatus` 0x800106ba). SmartScreen/antivirüs davranışı kullanıcı makinesinde doğrulanmalı. |

## Notlar ve bilinen kısıtlar
- WebView2 yok senaryosu (klasik sihirbaza düşüş) bu VM'de denenemedi (WebView2 kurulu); kod yolu yalnız yazıldı.
- Kurucu imzasız; içinde başka exe taşıdığı ve `%TEMP%`'e exe yazdığı için SmartScreen/antivirüs uyarısı olasılığı iç NSIS'ten yüksek olabilir.
- İlerleme çubuğu adım tabanlıdır (iç NSIS ilerleme bildirmez).
- Ekran görüntüleri VM dili İngilizce olduğundan çoğunlukla `TEKNOTERM_SETUP_LANG` ile zorlanan dille alındı (`_tr`/`_en`); gerçek kullanıcıda dil sistem arayüz dilinden gelir.
- Yerel derleme: `AWS_LC_SYS_PREBUILT_NASM=1` ile NASM kurmadan derlendi (CI'da NASM zaten var).

## TEK-800: uygulama içi "İndir ve güncelle" düğmesi (gerçek düğme testi)
Makine: aynı VM. İzleme: 100 ms aralıklı `Win32_Process` döngüsü (süreç başlangıç/bitiş zamanı).

**Yeniden üretim (v0.5.1, düğme gerçek fare tıklamasıyla, uygulama Başlat menüsü kısayolundan açıldı):**
- `curl.exe` GitHub API'yi sorguladı, sonra `TeknoTerm_0.6.0_x64-setup.exe`'yi `%TEMP%\TeknoTerm-update-setup.exe` olarak indirdi (6.221.312 bayt, tam). Uygulama kapandı.
- `%TEMP%\TeknoTerm-setup.log` hiç oluşmadı (v0.5.1 betiği log yazmaz; `setup.exe /S` hiç çalışmadı), kurucu süreci görülmedi, `DisplayVersion` 0.5.1 kaldı, uygulama yeniden açılmadı.
- Uygulamayı kendi aracımdan başlattığım ilk denemede PowerShell süreci uygulamayla aynı anda (≈150 ms içinde) bitti; Başlat menüsünden açılan ikinci denemede hiç görülemedi (100 ms'den kısa yaşadı). Bu yüzden "ebeveyn ölünce job object alt süreci öldürüyor" şüphesi ayrıca denendi.

**Kök neden (izole deney, ayrı bir Rust programıyla, `powershell.exe -NoProfile -NonInteractive -Command "Start-Sleep 2; Set-Content <dosya> ok"`):**

| `creation_flags` | Ebeveyn hemen çıkınca betik çalıştı mı |
|---|---|
| `0x08000008` (CREATE_NO_WINDOW \| DETACHED_PROCESS, v0.5.1/v0.6.0'ın kullandığı) | **Hayır** |
| `0x00000008` (yalnız DETACHED_PROCESS) | Hayır |
| `0x08000000` (yalnız CREATE_NO_WINDOW) | Evet |
| `0x00000200` (yalnız CREATE_NEW_PROCESS_GROUP) | Evet |
| `0x08000200` (CREATE_NO_WINDOW \| CREATE_NEW_PROCESS_GROUP) | **Evet** |

Ebeveyn 6 sn yaşarken `0x08000008` ile başlayan PowerShell `ExitStatus(0)` ile hemen bitti ve dosyayı yazmadı: yani sorun ebeveynin ölmesi (job object) değil, DETACHED_PROCESS'li `powershell.exe -Command`'ın betiği çalıştırmadan sessizce çıkması. Kurucu (`setup/`) tarafında düzeltilemez: kurucu hiç başlatılmıyor.

**Sonuç:** v0.5.1 ve v0.6.0 uygulamalarındaki güncelleyici (aynı bayrak) hiçbir zaman çalışmaz; kurulu sürümler değiştirilemez. Düzeltme v0.6.1'de (`CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP`). v0.5.1 / v0.6.0 → v0.6.1 için tek seferlik yol: kurucuyu elle indirip çift tıklamak.

**Düzeltmenin gerçek düğmeyle doğrulanması (VM):**
- Yayınlanmış v0.6.0 ile düğme (Başlat menüsünden açılış, gerçek tıklama): uygulama kapandı, PowerShell hiç görülmedi, `DisplayVersion` 0.6.0 kaldı → v0.6.0 da bozuk.
- Düzeltilmiş kod, sürümü yalnız test için 0.6.0 yapılmış yerel derleme (`cargo build --release --features tauri/custom-protocol`; yayın değil) kurulu 0.6.0'ın üstüne konup aynı düğmeyle, yayınlanmış v0.6.1 release'ine karşı denendi: `curl` indirdi → uygulama çıktı → `powershell.exe` yaşadı → `TeknoTerm-update-setup.exe /P` → `inner-setup.exe /S` → `teknoterm.exe` yeniden açıldı (~5 sn). `DisplayVersion` **0.6.1**, uygulama açık.
- Sınır: v0.5.1 → 0.6.x geçişi, kurulu v0.5.1 güncelleyicisi değiştirilemediği için düğmeyle mümkün değil; yalnız kurucuyu elle çalıştırarak olur. Yayınlanmış v0.6.1 uygulamasından daha yeni bir sürüme geçiş henüz denenemedi (daha yeni sürüm yok); test aynı kodla yapıldı.
