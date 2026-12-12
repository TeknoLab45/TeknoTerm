import { Switch } from "../form";
import { setSettings, useSettings } from "../../lib/settings";
import { Row, SectionShell } from "./ui";

export default function Files() {
  const f = useSettings().files;
  const set = (p: Partial<typeof f>) => setSettings("files", p);
  return (
    <SectionShell title="Dosyalar" section="files">
      <Row label="Gizli dosyaları göster" help="Adı nokta ile başlayan dosya ve klasörler (.bashrc, .ssh ...)."><Switch checked={f.showHidden} onChange={(v) => set({ showHidden: v })} /></Row>
      <Row label="Silmeden önce onay iste"><Switch checked={f.confirmDelete} onChange={(v) => set({ confirmDelete: v })} /></Row>
    </SectionShell>
  );
}
