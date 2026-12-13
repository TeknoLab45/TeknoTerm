import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "../lib/icons";
import { useT } from "../lib/i18n";

// Esc yalnızca en üstteki katmanı (modal ya da açık açılır liste) kapatır.
const stack: Array<{ id: symbol; onEsc: () => void }> = [];
let escBound = false;
function bindEsc() {
  if (escBound) return;
  escBound = true;
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || stack.length === 0) return;
    e.stopPropagation();
    stack[stack.length - 1].onEsc();
  }, true);
}
/** Açık bir açılır liste vb. için Esc katmanı: modalın üstünde yer alır. */
export function useEscLayer(active: boolean, onEsc: () => void) {
  const fn = useRef(onEsc);
  fn.current = onEsc;
  useEffect(() => {
    if (!active) return;
    bindEsc();
    const entry = { id: Symbol("esc"), onEsc: () => fn.current() };
    stack.push(entry);
    return () => { const i = stack.indexOf(entry); if (i >= 0) stack.splice(i, 1); };
  }, [active]);
}

export function Modal({ title, onClose, children, size = "md" }: {
  title: ReactNode; onClose: () => void; children: ReactNode; size?: "sm" | "md" | "lg" | "form";
}) {
  const t = useT();
  const downOnBackdrop = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEscLayer(true, () => closeRef.current());
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !panel.current) return;
      // Yalnız en üstteki modal odağı döndürür (açılır liste açıkken değil)
      const modals = document.querySelectorAll("[data-modal-panel]");
      if (modals[modals.length - 1] !== panel.current) return;
      const f = [...panel.current.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')]
        .filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null && x.tabIndex >= 0);
      if (f.length === 0) return;
      const i = f.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const width = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-3xl", form: "max-w-lg" }[size];
  return (
    <div
      onMouseDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (downOnBackdrop.current && e.target === e.currentTarget) onClose(); downOnBackdrop.current = false; }}
      className="fixed inset-0 bg-overlay z-50 flex items-center justify-center p-4"
    >
      <div ref={panel} data-modal-panel role="dialog" aria-modal="true" className={`bg-obsidian-850 amb-panel border border-obsidian-700 rounded-xl w-full ${width} shadow-pop animate-panel max-h-[90vh] flex flex-col`}>
        <div className="px-4 py-3 border-b border-obsidian-700 flex items-center justify-between shrink-0 min-w-0">
          <h3 className="text-sm font-semibold text-slate-100 truncate min-w-0">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 ml-3" title={t("common.close")}><X size={16} /></button>
        </div>
        <div className="overflow-y-auto min-h-0">{children}</div>
      </div>
    </div>
  );
}

interface ConfirmOpts { title: string; message: ReactNode; confirmLabel?: string; danger?: boolean }
interface PromptOpts { title: string; label?: string; initial?: string; confirmLabel?: string; validate?: (v: string) => string | null }

interface Dialogs {
  confirm: (o: ConfirmOpts) => Promise<boolean>;
  prompt: (o: PromptOpts) => Promise<string | null>;
}

const Ctx = createContext<Dialogs | null>(null);
export const useDialogs = () => useContext(Ctx)!;

type Active =
  | { kind: "confirm"; o: ConfirmOpts; res: (v: boolean) => void }
  | { kind: "prompt"; o: PromptOpts; res: (v: string | null) => void };

export function DialogProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<Active | null>(null);

  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((res) => setActive({ kind: "confirm", o, res })), []);
  const prompt = useCallback((o: PromptOpts) => new Promise<string | null>((res) => setActive({ kind: "prompt", o, res })), []);

  const close = (v: boolean | string | null) => {
    if (!active) return;
    if (active.kind === "confirm") active.res(v === true);
    else active.res(typeof v === "string" ? v : null);
    setActive(null);
  };

  return (
    <Ctx.Provider value={{ confirm, prompt }}>
      {children}
      {active?.kind === "confirm" && <ConfirmView o={active.o} onResult={close} />}
      {active?.kind === "prompt" && <PromptView o={active.o} onResult={close} />}
    </Ctx.Provider>
  );
}

function ConfirmView({ o, onResult }: { o: ConfirmOpts; onResult: (v: boolean) => void }) {
  const t = useT();
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => btn.current?.focus(), []);
  return (
    <Modal title={o.title} size="sm" onClose={() => onResult(false)}>
      <div className="p-4 space-y-4 text-xs">
        <div className="text-slate-300 leading-relaxed">{o.message}</div>
        <div className="flex justify-end gap-2">
          <button onClick={() => onResult(false)} className="px-3 py-2 rounded-lg bg-obsidian-800 text-slate-300">{t("common.cancel")}</button>
          <button ref={btn} onClick={() => onResult(true)}
            className={`px-4 py-2 rounded-lg font-semibold ${o.danger ? "bg-rose-600 hover:bg-rose-500 text-white" : "bg-amberwarm-500 hover:bg-amberwarm-400 text-[#090A0D]"}`}>
            {o.confirmLabel ?? (o.danger ? t("common.delete") : t("common.ok"))}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function PromptView({ o, onResult }: { o: PromptOpts; onResult: (v: string | null) => void }) {
  const t = useT();
  const [v, setV] = useState(o.initial ?? "");
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  return (
    <Modal title={o.title} size="sm" onClose={() => onResult(null)}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const t = v.trim();
          if (!t) return;
          const err = o.validate?.(t) ?? null;
          if (err) return setError(err);
          onResult(t);
        }}
        className="p-4 space-y-3 text-xs"
      >
        {o.label && <span className="text-slate-400">{o.label}</span>}
        <input ref={ref} className="inp font-mono" value={v} onChange={(e) => { setV(e.target.value); setError(null); }} />
        {error && <p className="text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => onResult(null)} className="px-3 py-2 rounded-lg bg-obsidian-800 text-slate-300">{t("common.cancel")}</button>
          <button type="submit" className="px-4 py-2 rounded-lg bg-amberwarm-500 hover:bg-amberwarm-400 text-[#090A0D] font-semibold">{o.confirmLabel ?? t("common.ok")}</button>
        </div>
      </form>
    </Modal>
  );
}
