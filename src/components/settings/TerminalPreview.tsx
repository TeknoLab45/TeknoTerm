import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { termTheme } from "../../lib/terminalThemes";
import { useSettings } from "../../lib/settings";
import { useTheme } from "../../lib/theme";
import { t as tr, useT } from "../../lib/i18n";

const sample = () =>
  "\x1b[1;32mroot@teknoterm\x1b[0m:\x1b[1;34m~\x1b[0m# ls -la\r\n" +
  "drwxr-xr-x  4 root root 4096 \x1b[34mprojeler\x1b[0m\r\n" +
  "-rwxr-xr-x  1 root root  812 \x1b[32mdeploy.sh\x1b[0m\r\n" +
  "\x1b[33m" + tr("prev.warn") + "\x1b[0m \x1b[31m" + tr("prev.err") + "\x1b[0m \x1b[36m" + tr("prev.info") + "\x1b[0m  ÇçĞğİıÖöŞşÜü 0O 1lI\r\n" +
  "\x1b[1;32mroot@teknoterm\x1b[0m:\x1b[1;34m~\x1b[0m# ";

/** Ayarların uygulandığı küçük gerçek xterm; bağlantısı yoktur. */
export default function TerminalPreview() {
  useT();
  const host = useRef<HTMLDivElement>(null);
  const term = useRef<Terminal | null>(null);
  const fit = useRef<FitAddon | null>(null);
  const c = useSettings().terminal;
  const lang = useSettings().general.lang;
  const theme = useTheme();

  useEffect(() => {
    const t = new Terminal({ disableStdin: true, rows: 6, cols: 60 });
    const f = new FitAddon();
    t.loadAddon(f);
    t.open(host.current!);
    term.current = t;
    fit.current = f;
    return () => t.dispose();
  }, []);

  useEffect(() => { term.current?.reset(); term.current?.write(sample()); }, [lang]);

  useEffect(() => {
    const t = term.current;
    if (!t) return;
    t.options.theme = termTheme(c.colorScheme, theme);
    t.options.fontFamily = `"${c.fontFamily}", monospace`;
    t.options.fontSize = c.fontSize;
    t.options.lineHeight = c.lineHeight;
    t.options.letterSpacing = c.letterSpacing;
    t.options.cursorStyle = c.cursorStyle;
    t.options.cursorBlink = c.cursorBlink;
  }, [c, theme]);

  return <div ref={host} className="rounded-lg border border-obsidian-700 p-2 overflow-hidden" style={{ background: termTheme(c.colorScheme, theme).background }} />;
}
