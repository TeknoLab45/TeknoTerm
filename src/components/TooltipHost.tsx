import { useEffect, useState } from "react";

/** Tarayıcının yerel `title` balonu yerine uygulama stilinde tooltip. `title` / `data-tip` özniteliklerini dinler. */
export default function TooltipHost() {
  const [tip, setTip] = useState<{ text: string; x: number; top: number; bottom: number } | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    let cur: HTMLElement | null = null;
    const find = (t: EventTarget | null) => (t instanceof Element ? (t.closest("[title],[data-tip]") as HTMLElement | null) : null);
    const hide = () => { window.clearTimeout(timer); cur = null; setTip(null); };

    const over = (e: MouseEvent) => {
      const el = find(e.target);
      if (!el || el === cur) return;
      const t = el.getAttribute("title");
      if (t) { el.setAttribute("data-tip", t); el.removeAttribute("title"); }
      const text = el.getAttribute("data-tip");
      if (!text) return;
      cur = el;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const r = el.getBoundingClientRect();
        setTip({ text, x: r.left + r.width / 2, top: r.top, bottom: r.bottom });
      }, 400);
    };
    const out = (e: MouseEvent) => {
      const el = find(e.target);
      if (el && el === cur && !(e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) hide();
    };
    document.addEventListener("mouseover", over, true);
    document.addEventListener("mouseout", out, true);
    document.addEventListener("mousedown", hide, true);
    document.addEventListener("keydown", hide, true);
    window.addEventListener("blur", hide);
    return () => {
      document.removeEventListener("mouseover", over, true);
      document.removeEventListener("mouseout", out, true);
      document.removeEventListener("mousedown", hide, true);
      document.removeEventListener("keydown", hide, true);
      window.removeEventListener("blur", hide);
      window.clearTimeout(timer);
    };
  }, []);

  if (!tip) return null;
  const below = tip.bottom + 40 < window.innerHeight;
  const left = Math.min(Math.max(tip.x, 90), window.innerWidth - 90);
  return (
    <div
      className="fixed z-[120] pointer-events-none px-2.5 py-1.5 rounded-lg bg-obsidian-700 border border-obsidian-600 text-[11px] leading-snug text-slate-100 shadow-pop max-w-[280px] whitespace-pre-line animate-panel"
      style={{ left, top: below ? tip.bottom + 8 : undefined, bottom: below ? undefined : window.innerHeight - tip.top + 8, transform: "translateX(-50%)" }}
    >
      {tip.text}
    </div>
  );
}
