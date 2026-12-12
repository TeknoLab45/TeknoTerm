import { Moon, Monitor, Sun } from "../../lib/icons";
import { Segmented, Switch } from "../form";
import { setSettings, useSettings } from "../../lib/settings";
import { setMode, useMode } from "../../lib/theme";
import { Row, SectionShell } from "./ui";

export default function Appearance() {
  const a = useSettings().appearance;
  const mode = useMode();
  const set = (p: Partial<typeof a>) => setSettings("appearance", p);
  return (
    <SectionShell title="Görünüm" section="appearance">
      <Row label="Tema">
        <Segmented value={mode} onChange={setMode} options={[
          { value: "dark", label: "Koyu", icon: <Moon size={13} /> },
          { value: "light", label: "Açık", icon: <Sun size={13} /> },
          { value: "system", label: "Sistem", icon: <Monitor size={13} /> },
        ]} />
      </Row>
      <Row label="Arayüz ölçeği" help="Tüm pencereyi yakınlaştırır (terminal dahil).">
        <Segmented value={String(a.scale) as "90" | "100" | "110" | "125"} onChange={(v) => set({ scale: Number(v) as typeof a.scale })}
          options={["90", "100", "110", "125"].map((v) => ({ value: v as "100", label: `%${v}` }))} />
      </Row>
      <Row label="Sunucu listesi açılışta açık" help="Soldaki sunucu kenar çubuğunun durumu; üst çubuktaki düğme de bu değeri değiştirir.">
        <Switch checked={a.sidebarOpen} onChange={(v) => set({ sidebarOpen: v })} />
      </Row>
      <Row label="Animasyonları azalt" help="Geçişleri ve hareketleri kapatır.">
        <Switch checked={a.reduceMotion} onChange={(v) => set({ reduceMotion: v })} />
      </Row>
    </SectionShell>
  );
}
