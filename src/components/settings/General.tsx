import { Segmented, Switch } from "../form";
import { setSettings, useSettings } from "../../lib/settings";
import { Row, SectionShell } from "./ui";

export default function General() {
  const g = useSettings().general;
  const set = (p: Partial<typeof g>) => setSettings("general", p);
  return (
    <SectionShell title="Genel" section="general">
      <Row label="Dil" help="Seçim kaydedilir; arayüz çevirisi bir sonraki sürümde etkinleşir.">
        <Segmented value={g.lang} onChange={(v) => set({ lang: v })} options={[{ value: "tr", label: "Türkçe" }, { value: "en", label: "English" }]} />
      </Row>
      <Row label="Açılışta göster" help="Uygulama açılınca ilk görünen sayfa.">
        <Segmented value={g.startup} onChange={(v) => set({ startup: v })} options={[{ value: "empty", label: "Boş ekran" }, { value: "dashboard", label: "Dashboard" }]} />
      </Row>
      <Row label="Bağlı oturum varken kapatırken sor" help="Pencere kapat düğmesine basılınca açık bağlantı varsa onay ister.">
        <Switch checked={g.confirmClose} onChange={(v) => set({ confirmClose: v })} />
      </Row>
    </SectionShell>
  );
}
