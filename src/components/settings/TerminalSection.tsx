import { Combobox, Segmented, Select, Switch } from "../form";
import { setSettings, useSettings } from "../../lib/settings";
import { Row, SectionShell } from "./ui";
import TerminalPreview from "./TerminalPreview";
import { locale, useT } from "../../lib/i18n";

const FONTS = ["JetBrains Mono", "Cascadia Mono", "Consolas", "Courier New"];
const opts = (a: number[], f: (n: number) => string = String) => a.map((n) => ({ value: n, label: f(n) }));

export default function TerminalSection() {
  const tm = useSettings().terminal;
  const tr = useT();
  const set = (p: Partial<typeof tm>) => setSettings("terminal", p);
  return (
    <SectionShell title={tr("set.terminal")} section="terminal">
      <div className="mb-2"><TerminalPreview /></div>
      <Row label={tr("set.font")} help={tr("set.fontHelp")}>
        <div className="w-56"><Combobox value={tm.fontFamily} onChange={(v) => v.trim() && set({ fontFamily: v.trim() })} options={FONTS} newLabel={tr("set.custom")} /></div>
      </Row>
      <Row label={tr("set.fontSize")}>
        <Select value={tm.fontSize} onChange={(v) => set({ fontSize: v })} options={opts(Array.from({ length: 15 }, (_, i) => i + 10), (n) => `${n} px`)} className="w-28" />
      </Row>
      <Row label={tr("set.lineHeight")}>
        <Select value={tm.lineHeight} onChange={(v) => set({ lineHeight: v })} options={opts([1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6], (n) => n.toFixed(1))} className="w-28" />
      </Row>
      <Row label={tr("set.letterSpacing")}>
        <Select value={tm.letterSpacing} onChange={(v) => set({ letterSpacing: v })} options={opts([0, 0.5, 1, 1.5, 2], (n) => `${n} px`)} className="w-28" />
      </Row>
      <Row label={tr("set.cursor")}>
        <Segmented value={tm.cursorStyle} onChange={(v) => set({ cursorStyle: v })} options={[{ value: "block", label: tr("set.cBlock") }, { value: "underline", label: tr("set.cUnderline") }, { value: "bar", label: tr("set.cBar") }]} />
      </Row>
      <Row label={tr("set.blink")}><Switch checked={tm.cursorBlink} onChange={(v) => set({ cursorBlink: v })} /></Row>
      <Row label={tr("set.scrollback")} help={tr("set.scrollbackHelp")}>
        <Select value={tm.scrollback} onChange={(v) => set({ scrollback: v })} options={opts([1000, 5000, 10000, 50000], (n) => n.toLocaleString(locale()))} className="w-28" />
      </Row>
      <Row label={tr("set.scheme")} help={tr("set.schemeHelp")}>
        <Select value={tm.colorScheme} onChange={(v) => set({ colorScheme: v })} className="w-40"
          options={[{ value: "auto", label: tr("set.schemeAuto") }, { value: "dracula", label: "Dracula" }, { value: "nord", label: "Nord" }, { value: "solarized", label: "Solarized Dark" }]} />
      </Row>
      <Row label={tr("set.copySel")} help={tr("set.copySelHelp")}><Switch checked={tm.copyOnSelect} onChange={(v) => set({ copyOnSelect: v })} /></Row>
      <Row label={tr("set.rightClick")}>
        <Segmented value={tm.rightClick} onChange={(v) => set({ rightClick: v })} options={[{ value: "menu", label: tr("set.rcMenu") }, { value: "paste", label: tr("term.paste") }]} />
      </Row>
      <Row label={tr("set.localShell")} help={tr("set.localShellHelp")}>
        <Select value={tm.localShell} onChange={(v) => set({ localShell: v })} className="w-44"
          options={[{ value: "auto", label: tr("set.shellAuto") }, { value: "powershell", label: "PowerShell" }, { value: "pwsh", label: "PowerShell 7" }, { value: "cmd", label: "cmd" }]} />
      </Row>
      <Row label={tr("set.bell")} help={tr("set.bellHelp")}>
        <Segmented value={tm.bell} onChange={(v) => set({ bell: v })} options={[{ value: "off", label: tr("set.bellOff") }, { value: "visual", label: tr("set.bellVisual") }]} />
      </Row>
    </SectionShell>
  );
}
