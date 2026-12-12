import { useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Play, Trash2 } from "../lib/icons";
import type { Host, Snippet } from "../types";
import { uid } from "../lib/api";
import { Modal } from "./Dialogs";
import { Checkbox, PasswordInput } from "./form";
import { useT } from "../lib/i18n";

export function PasswordPrompt({ host, onSubmit, onClose }: { host: Host; onSubmit: (secret: string, remember: boolean) => void; onClose: () => void }) {
  const t = useT();
  const [pw, setPw] = useState("");
  const [rem, setRem] = useState(true);
  return (
    <Modal title={t("pw.title", { who: `${host.user}@${host.host}` })} size="sm" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSubmit(pw, rem); }} className="p-4 space-y-3 text-xs">
        <PasswordInput autoFocus value={pw} onChange={setPw} />
        <Checkbox checked={rem} onChange={setRem} className="text-slate-400">{t("pw.remember")}</Checkbox>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg bg-obsidian-800 text-slate-300">{t("common.cancel")}</button>
          <button type="submit" className="px-4 py-2 rounded-lg bg-amberwarm-500 text-[#090A0D] font-semibold">{t("common.connect")}</button>
        </div>
      </form>
    </Modal>
  );
}

export function SnippetsModal({ snippets, onChange, onRun, onClose, canRun }: {
  snippets: Snippet[]; onChange: (s: Snippet[]) => void; onRun: (s: Snippet) => void; onClose: () => void; canRun: boolean;
}) {
  const t = useT();
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [cmd, setCmd] = useState("");

  const reset = () => { setEditId(null); setName(""); setCmd(""); };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editId) onChange(snippets.map((s) => (s.id === editId ? { ...s, name, command: cmd } : s)));
    else onChange([...snippets, { id: uid(), name, command: cmd }]);
    reset();
  };

  return (
    <Modal title={t("page.snippets")} onClose={onClose} size="lg">
      <div className="p-4 space-y-3 text-xs">
        <div className="space-y-1.5 max-h-72 overflow-y-auto">
          {snippets.length === 0 && <p className="text-slate-500">{t("snip.none")}</p>}
          {snippets.map((s) => (
            <div key={s.id} className="flex items-start gap-2 p-2 rounded-lg bg-obsidian-900 border border-obsidian-700">
              <div className="flex-1 min-w-0">
                <div className="text-slate-200 font-medium">{s.name}</div>
                <pre className="font-mono text-slate-400 whitespace-pre-wrap max-h-[3.6em] overflow-hidden">{s.command}</pre>
              </div>
              <button disabled={!canRun} title={t("common.run")} onClick={() => { onRun(s); onClose(); }} className="ico disabled:opacity-40"><Play size={13} /></button>
              <button title={t("common.edit")} onClick={() => { setEditId(s.id); setName(s.name); setCmd(s.command); }} className="ico"><Pencil size={13} /></button>
              <button title={t("common.delete")} onClick={() => onChange(snippets.filter((x) => x.id !== s.id))} className="ico hover:text-danger"><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
        <form onSubmit={submit} className="space-y-2 pt-2 border-t border-obsidian-700">
          <div className="text-slate-400">{editId ? t("snip.editTitle") : t("snip.newTitle")}</div>
          <input required className="inp" placeholder={t("common.name")} value={name} onChange={(e) => setName(e.target.value)} />
          <textarea required rows={5} spellCheck={false} className="inp font-mono resize-y" placeholder={"docker ps -a\ndocker logs --tail 50 app"} value={cmd} onChange={(e) => setCmd(e.target.value)} />
          <div className="flex justify-end gap-2">
            {editId && <button type="button" onClick={reset} className="px-3 py-2 rounded-lg bg-obsidian-800 text-slate-300">{t("common.discard")}</button>}
            <button className="px-4 py-2 rounded-lg bg-amberwarm-500 text-[#090A0D] font-semibold">{editId ? t("common.update") : t("common.add")}</button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

export interface PaletteItem { label: string; hint: string; run: () => void }

export function Palette({ items, onClose }: { items: PaletteItem[]; onClose: () => void }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const down = useRef(false);
  useEffect(() => ref.current?.focus(), []);
  const list = useMemo(() => items.filter((i) => (i.label + i.hint).toLowerCase().includes(q.toLowerCase())).slice(0, 30), [items, q]);
  return (
    <div
      onMouseDown={(e) => { down.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (down.current && e.target === e.currentTarget) onClose(); down.current = false; }}
      className="fixed inset-0 bg-overlay z-50 flex items-start justify-center pt-20 p-4"
    >
      <div className="bg-obsidian-850 amb-panel border border-obsidian-700 rounded-xl w-full max-w-xl shadow-pop overflow-hidden animate-panel">
        <input
          ref={ref}
          value={q}
          onChange={(e) => { setQ(e.target.value); setIdx(0); }}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            if (e.key === "ArrowDown") setIdx((i) => Math.min(i + 1, list.length - 1));
            if (e.key === "ArrowUp") setIdx((i) => Math.max(i - 1, 0));
            if (e.key === "Enter" && list[idx]) { list[idx].run(); onClose(); }
          }}
          placeholder={t("pal.placeholder")}
          className="w-full p-3.5 bg-transparent border-b border-obsidian-700 text-sm text-slate-100 placeholder-slate-500 outline-none"
        />
        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {list.map((i, n) => (
            <button key={i.label + i.hint} onClick={() => { i.run(); onClose(); }} onMouseEnter={() => setIdx(n)}
              className={`w-full text-left px-3 py-2 rounded-lg flex justify-between gap-3 text-xs ${n === idx ? "bg-obsidian-700" : ""}`}>
              <span className="text-slate-200">{i.label}</span><span className="text-slate-500 font-mono truncate">{i.hint}</span>
            </button>
          ))}
          {list.length === 0 && <p className="p-3 text-xs text-slate-500">{t("common.noResults")}</p>}
        </div>
      </div>
    </div>
  );
}
