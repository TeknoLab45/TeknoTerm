# Değişiklikler

## 2026-12-12 — TEK-778 — Coder — v0.2.1
- Parola girişinde keyboard-interactive (PAM) yedeği; bağlantı aşamalarına göre ayrıntılı hata mesajları (kimlik doğrulama yanıtı, PTY, kanal).

## 2026-12-11 — TEK-778 — Coder — v0.2.0
- Ortak parçalar: düzeltilmiş `Modal` (dışarı sürükle-bırak kapatmaz, Esc yalnız üstteki modalı kapatır), uygulama stilinde `ConfirmDialog`/`PromptDialog`, kendi sağ tık menüsü (`ContextMenu`), tarayıcı sağ tık menüsü ve (üretimde) tarayıcı kısayolları kapalı, ikonlar `lucide-react` SVG.
- Sidebar: tıklama açık sekmeye geçer (çift tık bağlantısı kalktı), gerçek durum noktası (yeşil/amber/kırmızı/gri), seçili sunucu amber, grup adedi, bağlıyken ping ve CPU, sağ tık menüsü (Bağlan, Yeni sekmede aç, Yeniden bağlan, Düzenle, Kopyala, Sil+onay). Sekme sağ tık menüsü (yeniden bağlan, çoğalt, kapat, diğerlerini/sağdakileri/tümünü kapat) ve `+` ile arama kutulu sunucu listesi.
- Oturum: görünüm seçici (Terminal + Dosyalar / Terminal / Dosyalar, hatırlanır, Ctrl+B), tasarıma uygun telemetri şeridi (CPU ve RAM çubukları, 5 sn yenileme, sekme/sidebar tıklamasında ve ⟳ ile anında), terminal alt başlığı, bağlanıyor/hata katmanı ("bağlanılıyor" satırı terminalden çıktı), terminal sağ tık menüsü (kopyala, yapıştır, tümünü seç, temizle).
- SFTP: oturum bağlantı başına bir kez açılıp yeniden kullanılıyor (klasör değişimi hızlandı), yüklenirken karartmalı katman ve eski yanıt koruması, dosya/klasör/boş alan sağ tık menüleri, İzinler penceresi (`sftp_chmod`), yolu yazarak gitme (yol çubuğuna tık / Ctrl+L), yeni dosya, F2/Delete/Enter kısayolları, tasarıma uygun editör (salt okunur mod, Ctrl+S, kaydedilmemiş değişiklik uyarısı).
- Snippet: çok satırlı komut, düzenleme, çok satırlıda onay, terminal altında hızlı komut çubuğu.

## 2026-12-11 — TEK-778 — Coder
- İlk iskelet: Tauri 2 + React + Tailwind arayüzü (NexusTerm taslağından), gerçek SSH/SFTP arka ucu (russh), snippet, komut paleti, telemetri.
- GitHub Actions: `ci.yml` (build + cargo check), `release.yml` (tag ile Windows derleme ve Release asset).
