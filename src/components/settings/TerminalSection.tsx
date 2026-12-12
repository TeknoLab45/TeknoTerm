import { Combobox, Segmented, Select, Switch } from "../form";
import { setSettings, useSettings } from "../../lib/settings";
import { Row, SectionShell } from "./ui";
import TerminalPreview from "./TerminalPreview";

const FONTS = ["JetBrains Mono", "Cascadia Mono", "Consolas", "Courier New"];
const opts = (a: number[], f: (n: number) => string = String) => a.map((n) => ({ value: n, label: f(n) }));

export default function TerminalSection() {
  const t = useSettings().terminal;
  const set = (p: Partial<typeof t>) => setSettings("terminal", p);
  return (
    <SectionShell title="Terminal" section="terminal">
      <div className="mb-2"><TerminalPreview /></div>
      <Row label="Yazı tipi" help="Listeden seçin ya da sistemde kurulu bir yazı tipi adı yazın. Bulunamazsa varsayılan tek aralıklı yazı tipi kullanılır.">
        <div className="w-56"><Combobox value={t.fontFamily} onChange={(v) => v.trim() && set({ fontFamily: v.trim() })} options={FONTS} newLabel="Özel" /></div>
      </Row>
      <Row label="Yazı boyutu">
        <Select value={t.fontSize} onChange={(v) => set({ fontSize: v })} options={opts(Array.from({ length: 15 }, (_, i) => i + 10), (n) => `${n} px`)} className="w-28" />
      </Row>
      <Row label="Satır yüksekliği">
        <Select value={t.lineHeight} onChange={(v) => set({ lineHeight: v })} options={opts([1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6], (n) => n.toFixed(1))} className="w-28" />
      </Row>
      <Row label="Harf aralığı">
        <Select value={t.letterSpacing} onChange={(v) => set({ letterSpacing: v })} options={opts([0, 0.5, 1, 1.5, 2], (n) => `${n} px`)} className="w-28" />
      </Row>
      <Row label="İmleç biçimi">
        <Segmented value={t.cursorStyle} onChange={(v) => set({ cursorStyle: v })} options={[{ value: "block", label: "Blok" }, { value: "underline", label: "Alt çizgi" }, { value: "bar", label: "Dikey çizgi" }]} />
      </Row>
      <Row label="İmleç yanıp sönsün"><Switch checked={t.cursorBlink} onChange={(v) => set({ cursorBlink: v })} /></Row>
      <Row label="Geri kaydırma satırı" help="Daha yüksek değer daha çok bellek kullanır.">
        <Select value={t.scrollback} onChange={(v) => set({ scrollback: v })} options={opts([1000, 5000, 10000, 50000], (n) => n.toLocaleString("tr-TR"))} className="w-28" />
      </Row>
      <Row label="Renk şeması" help="“Temaya uygun” uygulamanın koyu/açık temasını izler.">
        <Select value={t.colorScheme} onChange={(v) => set({ colorScheme: v })} className="w-40"
          options={[{ value: "auto", label: "Temaya uygun" }, { value: "dracula", label: "Dracula" }, { value: "nord", label: "Nord" }, { value: "solarized", label: "Solarized Dark" }]} />
      </Row>
      <Row label="Seçince kopyala" help="Fareyle seçilen metin otomatik panoya alınır."><Switch checked={t.copyOnSelect} onChange={(v) => set({ copyOnSelect: v })} /></Row>
      <Row label="Sağ tık">
        <Segmented value={t.rightClick} onChange={(v) => set({ rightClick: v })} options={[{ value: "menu", label: "Menü" }, { value: "paste", label: "Yapıştır" }]} />
      </Row>
      <Row label="Zil" help="Sunucu zil karakteri gönderince terminal kenarı kısa süre vurgulanır.">
        <Segmented value={t.bell} onChange={(v) => set({ bell: v })} options={[{ value: "off", label: "Kapalı" }, { value: "visual", label: "Görsel" }]} />
      </Row>
    </SectionShell>
  );
}
