# Skill denemesi: Taste Skill + Impeccable (TEK-876)

Hedef: Ayarlar > Hakkında (`src/components/settings/About.tsx`). Seçim nedeni: küçük, yalnız okuma ağırlıklı, mantıksız (davranış yok), düşük risk.

## Denetim bulguları (impeccable audit/critique, kod düzeyinde)
- Kısayol tuşu tek parça rozetti (`Ctrl+K` tek `kbd`); tuşlar ayrı görünmüyordu.
- Açıklama ve tuş sütun sırası ters: tuş solda sabit `w-16`, okuma akışı tuş -> eylem.
- Tuş rozeti 10px; satır dikey dolgusu dar. Başlık `div`, liste `div` yığını (anlamsal değil).
- Sürüm/lisans metni `slate-300` (kontrast sınırda).

## Yapılan
- Liste `ul/li`, başlık `h3` + `aria-labelledby`; eylem solda, tuşlar sağda; her tuş ayrı `kbd` (11px, alt kenar kalın), `+` ayracı `aria-hidden`.
- Sürüm/lisans metni `slate-200`. Metin, i18n anahtarları ve davranış değişmedi.
- Test: `npm run build` geçti. Ekran görüntüsü alınmadı (Tauri uygulaması; bu makinede çalıştırılabilir ekran yok).
