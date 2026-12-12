import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Eye, EyeOff, Minus, Plus } from "../../lib/icons";
import { useEscLayer } from "../Dialogs";
import { useT } from "../../lib/i18n";

/* ------------------------------------------------------------------ Checkbox */
export function Checkbox({ checked, onChange, indeterminate, disabled, children, className = "" }: {
  checked: boolean; onChange: (v: boolean) => void; indeterminate?: boolean; disabled?: boolean; children?: ReactNode; className?: string;
}) {
  const on = checked || !!indeterminate;
  return (
    <label className={`inline-flex items-center gap-2 select-none ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"} ${className}`}>
      <input type="checkbox" className="sr-only peer" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className={`w-[14px] h-[14px] shrink-0 rounded-[4px] border flex items-center justify-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-amberwarm-500/70 ${on ? "bg-amberwarm-500 border-amberwarm-500 text-[#090A0D]" : "bg-obsidian-900 border-obsidian-600"}`}>
        {indeterminate && !checked ? <Minus size={10} stroke={3.4} /> : checked ? <Check size={10} stroke={3.4} /> : null}
      </span>
      {children}
    </label>
  );
}

/* ------------------------------------------------------------------ Switch */
export function Switch({ checked, onChange, disabled, children }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; children?: ReactNode }) {
  return (
    <label className={`inline-flex items-center gap-2.5 select-none ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
      <input type="checkbox" role="switch" className="sr-only peer" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className={`relative w-7 h-4 rounded-full shrink-0 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-amberwarm-500/70 ${checked ? "bg-amberwarm-500" : "bg-obsidian-600"}`}>
        <span className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-3" : ""}`} />
      </span>
      {children}
    </label>
  );
}

/* ------------------------------------------------------------------ Segmented */
export function Segmented<T extends string>({ value, onChange, options, className = "", size = "md" }: {
  value: T; onChange: (v: T) => void; options: Array<{ value: T; label?: string; icon?: ReactNode; title?: string }>; className?: string; size?: "sm" | "md";
}) {
  const move = (d: number) => {
    const i = options.findIndex((o) => o.value === value);
    onChange(options[(i + d + options.length) % options.length].value);
  };
  return (
    <div role="radiogroup" className={`inline-flex rounded-md border border-obsidian-700 overflow-hidden ${className}`}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); move(1); }
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      }}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} tabIndex={value === o.value ? 0 : -1} title={o.title}
          onClick={() => onChange(o.value)}
          className={`${size === "sm" ? "h-7 px-2" : "h-8 px-3"} flex items-center justify-center gap-1.5 text-[11px] ${value === o.value ? "bg-amberwarm-500 text-[#090A0D] font-semibold" : "bg-obsidian-850 text-slate-400 hover:bg-obsidian-800"}`}>
          {o.icon}{o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Popup (Select / Combobox ortak listesi) */
function useAnchor(open: boolean, ref: React.RefObject<HTMLElement>) {
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; width: number; maxH: number } | null>(null);
  useLayoutEffect(() => {
    if (!open || !ref.current) { setPos(null); return; }
    const calc = () => {
      const r = ref.current!.getBoundingClientRect();
      const below = window.innerHeight - r.bottom;
      const up = below < 200 && r.top > below;
      setPos({ left: r.left, width: r.width, top: up ? undefined : r.bottom + 4, bottom: up ? window.innerHeight - r.top + 4 : undefined, maxH: Math.min(260, (up ? r.top : below) - 12) });
    };
    calc();
    window.addEventListener("resize", calc);
    window.addEventListener("scroll", calc, true);
    return () => { window.removeEventListener("resize", calc); window.removeEventListener("scroll", calc, true); };
  }, [open, ref]);
  return pos;
}

function Popup({ pos, onClose, children }: { pos: NonNullable<ReturnType<typeof useAnchor>>; onClose: () => void; children: ReactNode }) {
  return createPortal(
    <>
      <div className="fixed inset-0 z-[130]" onMouseDown={onClose} />
      <div className="fixed z-[131] bg-obsidian-800 border border-obsidian-600 rounded-lg shadow-pop py-1 overflow-y-auto animate-panel"
        style={{ left: pos.left, top: pos.top, bottom: pos.bottom, minWidth: pos.width, maxHeight: pos.maxH }}>
        {children}
      </div>
    </>,
    document.body,
  );
}

const optCls = (active: boolean) => `w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-left ${active ? "bg-obsidian-700 text-slate-100" : "text-slate-200"}`;

/* ------------------------------------------------------------------ Select */
export function Select<T extends string | number>({ value, onChange, options, className = "", compact }: {
  value: T; onChange: (v: T) => void; options: Array<{ value: T; label: string }>; className?: string; compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const pos = useAnchor(open, btn);
  useEscLayer(open, () => setOpen(false));
  const cur = options.find((o) => o.value === value);
  const choose = (v: T) => { onChange(v); setOpen(false); btn.current?.focus(); };
  return (
    <>
      <button ref={btn} type="button" aria-haspopup="listbox" aria-expanded={open}
        onClick={() => { setHi(Math.max(0, options.findIndex((o) => o.value === value))); setOpen((v) => !v); }}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); setHi(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true); }
          else if (open && e.key === "ArrowDown") { e.preventDefault(); setHi((i) => Math.min(i + 1, options.length - 1)); }
          else if (open && e.key === "ArrowUp") { e.preventDefault(); setHi((i) => Math.max(i - 1, 0)); }
          else if (open && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); choose(options[hi].value); }
        }}
        className={`${compact ? "h-7 px-2 text-[11px]" : "inp !flex items-center justify-between"} flex items-center gap-2 bg-obsidian-900 border border-obsidian-700 rounded-md text-slate-200 hover:border-obsidian-600 ${className}`}>
        <span className="truncate">{cur?.label ?? ""}</span>
        <ChevronDown size={12} className="text-slate-500 shrink-0" />
      </button>
      {open && pos && (
        <Popup pos={pos} onClose={() => setOpen(false)}>
          {options.map((o, i) => (
            <button key={String(o.value)} type="button" onMouseEnter={() => setHi(i)} onClick={() => choose(o.value)} className={optCls(i === hi)}>
              <span className="w-3 shrink-0">{o.value === value && <Check size={12} className="text-accent" />}</span>
              <span className="truncate">{o.label}</span>
            </button>
          ))}
        </Popup>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ Combobox */
export function Combobox({ value, onChange, options, placeholder, newLabel, id }: {
  value: string; onChange: (v: string) => void; options: string[]; placeholder?: string; newLabel?: string; id?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const [typed, setTyped] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const pos = useAnchor(open, wrap);
  useEscLayer(open, () => setOpen(false));
  const q = typed ? value.trim().toLowerCase() : "";
  const list = useMemo(() => options.filter((o) => o.toLowerCase().includes(q)), [options, q]);
  const exact = options.some((o) => o.toLowerCase() === value.trim().toLowerCase());
  const showNew = typed && value.trim() !== "" && !exact;
  const items = [...list.map((o) => ({ v: o, isNew: false })), ...(showNew ? [{ v: value.trim(), isNew: true }] : [])];
  const choose = (v: string) => { onChange(v); setOpen(false); setTyped(false); };
  return (
    <div ref={wrap} className="relative">
      <input id={id} className="inp !pr-7" value={value} placeholder={placeholder} autoComplete="off"
        onChange={(e) => { onChange(e.target.value); setTyped(true); setHi(0); setOpen(true); }}
        onFocus={() => setTyped(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setHi((i) => Math.min(i + 1, items.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi((i) => Math.max(i - 1, 0)); }
          else if (e.key === "Enter" && open && items[hi]) { e.preventDefault(); e.stopPropagation(); choose(items[hi].v); }
        }} />
      <button type="button" tabIndex={-1} onClick={() => { setTyped(false); setOpen((v) => !v); }} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"><ChevronDown size={13} /></button>
      {open && pos && items.length > 0 && (
        <Popup pos={pos} onClose={() => setOpen(false)}>
          {items.map((it, i) => (
            <button key={(it.isNew ? "+" : "") + it.v} type="button" onMouseEnter={() => setHi(i)} onClick={() => choose(it.v)} className={optCls(i === hi)}>
              {it.isNew ? <><Plus size={12} className="text-accent shrink-0" /><span className="truncate">{newLabel ?? t("form.new")}: <b>{it.v}</b></span></> : <><span className="w-3 shrink-0">{it.v === value && <Check size={12} className="text-accent" />}</span><span className="truncate">{it.v}</span></>}
            </button>
          ))}
        </Popup>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Field */
export function Field({ label, required, help, error, className = "", children }: {
  label?: ReactNode; required?: boolean; help?: ReactNode; error?: string | null; className?: string; children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={`block ${className}`}>
      {label && <label htmlFor={id} className="block text-slate-400 mb-1">{label}{required && <span className="text-accent ml-0.5">*</span>}</label>}
      {children(id)}
      {error ? <p className="mt-1 text-[11px] text-danger">{error}</p> : help ? <p className="mt-1 text-[11px] text-slate-500">{help}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ PasswordInput */
export function PasswordInput({ value, onChange, placeholder, autoFocus, id, invalid }: {
  value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean; id?: string; invalid?: boolean;
}) {
  const t = useT();
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
  return (
    <div>
      <div className="relative">
        <input ref={ref} id={id} type={show ? "text" : "password"} className={`inp !pr-8 font-mono ${invalid ? "!border-danger" : ""}`} value={value} placeholder={placeholder}
          autoComplete="off" onChange={(e) => onChange(e.target.value)}
          onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))} onKeyDown={(e) => setCaps(e.getModifierState("CapsLock"))} onBlur={() => setCaps(false)} />
        <button type="button" tabIndex={-1} title={show ? t("form.hide") : t("form.show")} onClick={() => setShow((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
          {show ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
      </div>
      {caps && <p className="mt-1 text-[11px] text-warn">{t("form.capsLock")}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ Popover (serbest içerikli açılır kart) */
export function Popover({ anchor, open, onClose, width = 340, children }: {
  anchor: React.RefObject<HTMLElement>; open: boolean; onClose: () => void; width?: number; children: ReactNode;
}) {
  const pos = useAnchor(open, anchor);
  useEscLayer(open, onClose);
  if (!open || !pos) return null;
  return createPortal(
    <>
      <div className="fixed inset-0 z-[130]" onMouseDown={onClose} />
      <div className="fixed z-[131] bg-obsidian-850 border border-obsidian-600 rounded-xl shadow-pop overflow-y-auto animate-panel"
        style={{ left: Math.min(pos.left, window.innerWidth - width - 12), top: pos.top, bottom: pos.bottom, width, maxHeight: pos.top !== undefined ? window.innerHeight - pos.top - 12 : window.innerHeight - (pos.bottom ?? 0) - 12 }}>
        {children}
      </div>
    </>,
    document.body,
  );
}
