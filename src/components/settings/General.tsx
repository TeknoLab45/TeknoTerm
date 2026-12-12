import { Segmented, Switch } from "../form";
import { setSettings, useSettings } from "../../lib/settings";
import { Row, SectionShell } from "./ui";
import { useT } from "../../lib/i18n";

export default function General() {
  const t = useT();
  const g = useSettings().general;
  const set = (p: Partial<typeof g>) => setSettings("general", p);
  return (
    <SectionShell title={t("set.general")} section="general">
      <Row label={t("set.lang")} help={t("set.langHelp")}>
        <Segmented value={g.lang} onChange={(v) => set({ lang: v })} options={[{ value: "tr", label: "Türkçe" }, { value: "en", label: "English" }]} />
      </Row>
      <Row label={t("set.startup")} help={t("set.startupHelp")}>
        <Segmented value={g.startup} onChange={(v) => set({ startup: v })} options={[{ value: "empty", label: t("set.startEmpty") }, { value: "dashboard", label: "Dashboard" }]} />
      </Row>
      <Row label={t("set.confirmClose")} help={t("set.confirmCloseHelp")}>
        <Switch checked={g.confirmClose} onChange={(v) => set({ confirmClose: v })} />
      </Row>
    </SectionShell>
  );
}
