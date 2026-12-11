import { useRef } from "react";

const KEYWORDS = new Set([
  "if", "then", "else", "elif", "fi", "for", "while", "until", "do", "done", "case", "esac", "in", "function",
  "select", "time", "return", "exit", "break", "continue",
]);
const BUILTINS = new Set([
  "echo", "cd", "export", "source", "alias", "unset", "local", "read", "set", "shift", "eval", "exec", "test",
  "sudo", "printf", "trap", "declare", "true", "false", "kill", "wait", "type",
]);

type Tok = { t: string; c: string };

/** Küçük bir bash renklendiricisi (yorum, string, değişken, anahtar kelime, bayrak, sayı, operatör). */
export function highlightBash(src: string): Tok[] {
  const out: Tok[] = [];
  const push = (t: string, c: string) => t && out.push({ t, c });
  const lines = src.split("\n");
  lines.forEach((line, li) => {
    let i = 0;
    let cmdPos = true; // satır başı / | ; && sonrası komut konumu
    while (i < line.length) {
      const rest = line.slice(i);
      let m: RegExpMatchArray | null;
      if ((m = rest.match(/^\s+/))) { push(m[0], ""); i += m[0].length; continue; }
      if (rest[0] === "#") { push(rest, "text-slate-500 italic"); i = line.length; break; }
      if ((m = rest.match(/^"(?:[^"\\]|\\.)*"?/))) { push(m[0], "text-success"); i += m[0].length; cmdPos = false; continue; }
      if ((m = rest.match(/^'[^']*'?/))) { push(m[0], "text-success"); i += m[0].length; cmdPos = false; continue; }
      if ((m = rest.match(/^\$(?:\{[^}]*\}?|\([^)]*\)?|[A-Za-z_][A-Za-z0-9_]*|[0-9?@#$!*-])/))) { push(m[0], "text-info"); i += m[0].length; cmdPos = false; continue; }
      if ((m = rest.match(/^(?:&&|\|\||>>|2>&1|[|;&<>])/))) { push(m[0], "text-danger"); i += m[0].length; cmdPos = true; continue; }
      if ((m = rest.match(/^-{1,2}[A-Za-z0-9][A-Za-z0-9_-]*/))) { push(m[0], "text-violet-700 dark:text-violet-400"); i += m[0].length; cmdPos = false; continue; }
      if ((m = rest.match(/^[A-Za-z_][A-Za-z0-9_]*=/))) { push(m[0], "text-info"); i += m[0].length; continue; }
      if ((m = rest.match(/^\d+(?:\.\d+)?\b/))) { push(m[0], "text-warn"); i += m[0].length; cmdPos = false; continue; }
      if ((m = rest.match(/^[^\s"'$|;&<>#]+/))) {
        const w = m[0];
        if (KEYWORDS.has(w)) { push(w, "text-fuchsia-700 dark:text-fuchsia-400 font-semibold"); cmdPos = true; }
        else if (BUILTINS.has(w)) { push(w, "text-accent"); cmdPos = false; }
        else if (cmdPos) { push(w, "text-accent-strong font-semibold"); cmdPos = false; }
        else push(w, "");
        i += w.length; continue;
      }
      push(rest[0], ""); i += 1;
    }
    if (li < lines.length - 1) push("\n", "");
  });
  return out;
}

/** Textarea + altına renkli <pre> bindirmesi. Metin textarea'da, renk arka katmanda. */
export default function BashEditor({ value, onChange, onSave }: { value: string; onChange: (v: string) => void; onSave?: () => void }) {
  const pre = useRef<HTMLPreElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const lineCount = value.split("\n").length;
  const shared = "font-mono text-[12.5px] leading-5 p-3 whitespace-pre m-0 border-0";
  return (
    <div className="relative flex-1 min-h-0 flex bg-obsidian-900 border border-obsidian-700 rounded-lg overflow-hidden focus-within:border-amberwarm-500">
      <div ref={gutter} className="shrink-0 w-10 overflow-hidden text-right pr-2 pt-3 text-[12.5px] leading-5 font-mono text-slate-500 bg-obsidian-850 border-r border-obsidian-700 select-none">
        {Array.from({ length: lineCount }, (_, i) => <div key={i}>{i + 1}</div>)}
      </div>
      <div className="relative flex-1 min-w-0">
        <pre ref={pre} aria-hidden className={`${shared} absolute inset-0 overflow-hidden pointer-events-none text-slate-200`}>
          {highlightBash(value).map((k, i) => <span key={i} className={k.c}>{k.t}</span>)}{"\n"}
        </pre>
        <textarea
          value={value}
          spellCheck={false}
          onChange={(e) => onChange(e.target.value)}
          onScroll={(e) => {
            const t = e.currentTarget;
            if (pre.current) { pre.current.scrollTop = t.scrollTop; pre.current.scrollLeft = t.scrollLeft; }
            if (gutter.current) gutter.current.scrollTop = t.scrollTop;
          }}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); onSave?.(); }
            if (e.key === "Tab") {
              e.preventDefault();
              const t = e.currentTarget;
              const { selectionStart: s, selectionEnd: en } = t;
              onChange(value.slice(0, s) + "  " + value.slice(en));
              requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = s + 2; });
            }
          }}
          className={`${shared} absolute inset-0 w-full h-full resize-none outline-none bg-transparent text-transparent caret-amberwarm-400 selection:bg-amberwarm-500/30 overflow-auto`}
        />
      </div>
    </div>
  );
}
