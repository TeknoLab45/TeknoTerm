import { Switch } from "../form";
import { setSettings, useSettings } from "../../lib/settings";
import { Row, SectionShell } from "./ui";
import { useT } from "../../lib/i18n";

export default function Files() {
  const t = useT();
  const f = useSettings().files;
  const set = (p: Partial<typeof f>) => setSettings("files", p);
  return (
    <SectionShell title={t("set.files")} section="files">
      <Row label={t("set.hidden")} help={t("set.hiddenHelp")}><Switch checked={f.showHidden} onChange={(v) => set({ showHidden: v })} /></Row>
      <Row label={t("set.confirmDel")}><Switch checked={f.confirmDelete} onChange={(v) => set({ confirmDelete: v })} /></Row>
    </SectionShell>
  );
}
