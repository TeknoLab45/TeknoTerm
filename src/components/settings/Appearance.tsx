import { Moon, Monitor, Sun } from "../../lib/icons";
import { Segmented, Switch } from "../form";
import { setSettings, useSettings } from "../../lib/settings";
import { setMode, useMode } from "../../lib/theme";
import { Row, SectionShell } from "./ui";
import { useT } from "../../lib/i18n";

export default function Appearance() {
  const t = useT();
  const a = useSettings().appearance;
  const mode = useMode();
  const set = (p: Partial<typeof a>) => setSettings("appearance", p);
  return (
    <SectionShell title={t("set.appearance")} section="appearance">
      <Row label={t("set.theme")}>
        <Segmented value={mode} onChange={setMode} options={[
          { value: "dark", label: t("theme.dark"), icon: <Moon size={13} /> },
          { value: "light", label: t("theme.light"), icon: <Sun size={13} /> },
          { value: "system", label: t("theme.system"), icon: <Monitor size={13} /> },
        ]} />
      </Row>
      <Row label={t("set.scale")} help={t("set.scaleHelp")}>
        <Segmented value={String(a.scale) as "90" | "100" | "110" | "125"} onChange={(v) => set({ scale: Number(v) as typeof a.scale })}
          options={["90", "100", "110", "125"].map((v) => ({ value: v as "100", label: `%${v}` }))} />
      </Row>
      <Row label={t("set.sidebar")} help={t("set.sidebarHelp")}>
        <Switch checked={a.sidebarOpen} onChange={(v) => set({ sidebarOpen: v })} />
      </Row>
      <Row label={t("set.ambient")} help={t("set.ambientHelp")}>
        <Switch checked={a.ambient} onChange={(v) => set({ ambient: v })} />
      </Row>
      <Row label={t("set.motion")} help={t("set.motionHelp")}>
        <Switch checked={a.reduceMotion} onChange={(v) => set({ reduceMotion: v })} />
      </Row>
    </SectionShell>
  );
}
