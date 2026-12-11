import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";

export type MenuItem =
  | "sep"
  | { label: string; icon?: ReactNode; shortcut?: string; danger?: boolean; disabled?: boolean; onClick: () => void };

type Open = (e: MouseEvent | { clientX: number; clientY: number; preventDefault: () => void; stopPropagation: () => void }, items: MenuItem[]) => void;

const Ctx = createContext<Open>(() => {});
export const useMenu = () => useContext(Ctx);

export function MenuProvider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const open = useCallback<Open>((e, items) => {
    e.preventDefault();
    e.stopPropagation();
    if (items.length) setMenu({ x: e.clientX, y: e.clientY, items });
  }, []);

  // Tarayıcının varsayılan menüsünü kapat; yalnız input/textarea (xterm hariç) kalsın.
  useEffect(() => {
    const onCtx = (e: globalThis.MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea") && !t.closest(".xterm")) return;
      e.preventDefault();
    };
    window.addEventListener("contextmenu", onCtx);
    return () => window.removeEventListener("contextmenu", onCtx);
  }, []);

  return (
    <Ctx.Provider value={open}>
      {children}
      {menu && <MenuView {...menu} onClose={() => setMenu(null)} />}
    </Ctx.Provider>
  );
}

function MenuView({ x, y, items, onClose }: { x: number; y: number; items: MenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });
  const actionable = items.map((it, i) => (it !== "sep" && !it.disabled ? i : -1)).filter((i) => i >= 0);
  const [idx, setIdx] = useState(actionable[0] ?? -1);

  useLayoutEffect(() => {
    const r = ref.current!.getBoundingClientRect();
    setPos({ x: Math.max(4, Math.min(x, window.innerWidth - r.width - 4)), y: Math.max(4, Math.min(y, window.innerHeight - r.height - 4)) });
  }, [x, y]);

  useEffect(() => {
    const close = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const p = actionable.indexOf(idx);
        const n = e.key === "ArrowDown" ? (p + 1) % actionable.length : (p - 1 + actionable.length) % actionable.length;
        setIdx(actionable[n]);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const it = items[idx];
        if (it && it !== "sep") { onClose(); it.onClick(); }
      }
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("blur", close);
    window.addEventListener("resize", close);
    window.addEventListener("wheel", close, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("blur", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("wheel", close, true);
    };
  });

  return (
    <div className="fixed inset-0 z-[70]" onMouseDown={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }}>
      <div
        ref={ref}
        onMouseDown={(e) => e.stopPropagation()}
        style={{ left: pos.x, top: pos.y }}
        className="absolute min-w-[200px] bg-obsidian-800 border border-obsidian-600 rounded-lg shadow-2xl py-1 text-xs animate-panel"
      >
        {items.map((it, i) =>
          it === "sep" ? (
            <div key={i} className="my-1 border-t border-obsidian-700" />
          ) : (
            <button
              key={i}
              disabled={it.disabled}
              onMouseEnter={() => !it.disabled && setIdx(i)}
              onClick={() => { onClose(); it.onClick(); }}
              className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-left disabled:opacity-40 ${
                i === idx ? (it.danger ? "bg-rose-600/20" : "bg-obsidian-700") : ""
              } ${it.danger ? "text-rose-400" : "text-slate-200"}`}
            >
              <span className="w-4 h-4 flex items-center justify-center text-slate-400">{it.icon}</span>
              <span className="flex-1">{it.label}</span>
              {it.shortcut && <span className="text-[10px] text-slate-500 font-mono">{it.shortcut}</span>}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
