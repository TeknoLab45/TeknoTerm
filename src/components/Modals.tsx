import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import type { Host, Snippet } from "../types";
import { uid } from "../lib/api";

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div onClick={(e) => e.target === e.currentTarget && onClose()} className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className={`bg-obsidian-850 border border-obsidian-700 rounded-xl w-full ${wide ? "max-w-2xl" : "max-w-md"} shadow-2xl animate-panel max-h-[90vh] overflow-y-auto`}>
        <div className="px-4 py-3 border-b border-obsidian-700 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function HostForm({ initial, groups, onSave, onClose }: {
  initial: Host | null; groups: string[]; onSave: (h: Host, secret: string) => void; onClose: () => void;
}) {
  const [h, setH] = useState<Host>(
    initial ?? { id: uid(), name: "", group: groups[0] ?? "GENEL", host: "", port: 22, user: "root", auth: "password" },
  );
  const [secret, setSecret] = useState("");
  const set = <K extends keyof Host>(k: K, v: Host[K]) => setH({ ...h, [k]: v });
  return (
    <Modal title={initial ? "Sunucuyu Düzenle" : "Yeni SSH / SFTP Sunucusu"} onClose={onClose}>
      <form
        onSubmit={(e) => { e.preventDefault(); onSave({ ...h, group: h.group.trim() || "GENEL" }, secret); }}
        className="p-4 space-y-3 text-xs"
      >
        <label className="block"><span className="text-slate-400">Etiket</span>
          <input required className="inp mt-1" value={h.name} onChange={(e) => set("name", e.target.value)} placeholder="hetzner-db-01" /></label>
        <div className="grid grid-cols-3 gap-2">
          <label className="col-span-2 block"><span className="text-slate-400">IP / Hostname</span>
            <input required className="inp mt-1 font-mono" value={h.host} onChange={(e) => set("host", e.target.value)} /></label>
          <label className="block"><span className="text-slate-400">Port</span>
            <input type="number" min={1} max={65535} className="inp mt-1 font-mono" value={h.port} onChange={(e) => set("port", Number(e.target.value) || 22)} /></label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block"><span className="text-slate-400">Kullanıcı</span>
            <input required className="inp mt-1 font-mono" value={h.user} onChange={(e) => set("user", e.target.value)} /></label>
          <label className="block"><span className="text-slate-400">Grup</span>
            <input list="groups" className="inp mt-1" value={h.group} onChange={(e) => set("group", e.target.value)} />
            <datalist id="groups">{groups.map((g) => <option key={g} value={g} />)}</datalist></label>
        </div>
        <div className="flex gap-4 text-slate-300">
          <label><input type="radio" checked={h.auth === "password"} onChange={() => set("auth", "password")} /> Parola</label>
          <label><input type="radio" checked={h.auth === "key"} onChange={() => set("auth", "key")} /> SSH anahtarı</label>
        </div>
        {h.auth === "key" && (
          <div className="flex gap-2">
            <input required className="inp font-mono" placeholder="C:\Users\...\.ssh\id_ed25519" value={h.keyPath ?? ""} onChange={(e) => set("keyPath", e.target.value)} />
            <button type="button" className="btn-s" onClick={async () => { const f = await open({ multiple: false }); if (typeof f === "string") set("keyPath", f); }}>Seç</button>
          </div>
        )}
        <label className="block"><span className="text-slate-400">{h.auth === "key" ? "Anahtar parolası (isteğe bağlı)" : "Parola"} — Windows Kimlik Bilgileri Yöneticisi'nde saklanır</span>
          <input type="password" className="inp mt-1" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder={initial ? "(değiştirmek için yazın)" : ""} /></label>
        <div className="pt-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg bg-obsidian-800 text-slate-300">İptal</button>
          <button type="submit" className="px-4 py-2 rounded-lg bg-amberwarm-500 hover:bg-amberwarm-400 text-obsidian-950 font-semibold">Kaydet</button>
        </div>
      </form>
    </Modal>
  );
}

export function PasswordPrompt({ host, onSubmit, onClose }: { host: Host; onSubmit: (secret: string, remember: boolean) => void; onClose: () => void }) {
  const [pw, setPw] = useState("");
  const [rem, setRem] = useState(true);
  return (
    <Modal title={`${host.user}@${host.host} parolası`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSubmit(pw, rem); }} className="p-4 space-y-3 text-xs">
        <input autoFocus type="password" className="inp" value={pw} onChange={(e) => setPw(e.target.value)} />
        <label className="flex items-center gap-2 text-slate-400"><input type="checkbox" checked={rem} onChange={(e) => setRem(e.target.checked)} /> Hatırla (Windows Kimlik Bilgileri Yöneticisi)</label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg bg-obsidian-800 text-slate-300">İptal</button>
          <button type="submit" className="px-4 py-2 rounded-lg bg-amberwarm-500 text-obsidian-950 font-semibold">Bağlan</button>
        </div>
      </form>
    </Modal>
  );
}

export function SnippetsModal({ snippets, onChange, onRun, onClose, canRun }: {
  snippets: Snippet[]; onChange: (s: Snippet[]) => void; onRun: (s: Snippet) => void; onClose: () => void; canRun: boolean;
}) {
  const [name, setName] = useState("");
  const [cmd, setCmd] = useState("");
  return (
    <Modal title="Snippetler" onClose={onClose} wide>
      <div className="p-4 space-y-3 text-xs">
        <div className="space-y-1.5 max-h-72 overflow-y-auto">
          {snippets.length === 0 && <p className="text-slate-500">Henüz snippet yok.</p>}
          {snippets.map((s) => (
            <div key={s.id} className="flex items-center gap-2 p-2 rounded-lg bg-obsidian-900 border border-obsidian-700">
              <div className="flex-1 min-w-0">
                <div className="text-slate-200 font-medium">{s.name}</div>
                <div className="font-mono text-slate-400 truncate">{s.command}</div>
              </div>
              <button disabled={!canRun} onClick={() => { onRun(s); onClose(); }} className="btn-s disabled:opacity-40">Çalıştır</button>
              <button onClick={() => onChange(snippets.filter((x) => x.id !== s.id))} className="ico hover:text-rose-400">✕</button>
            </div>
          ))}
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); onChange([...snippets, { id: uid(), name, command: cmd }]); setName(""); setCmd(""); }}
          className="grid grid-cols-12 gap-2 pt-2 border-t border-obsidian-700"
        >
          <input required className="inp col-span-3" placeholder="Ad" value={name} onChange={(e) => setName(e.target.value)} />
          <input required className="inp col-span-7 font-mono" placeholder="docker ps -a" value={cmd} onChange={(e) => setCmd(e.target.value)} />
          <button className="col-span-2 rounded-lg bg-amberwarm-500 text-obsidian-950 font-semibold">Ekle</button>
        </form>
      </div>
    </Modal>
  );
}

export interface PaletteItem { label: string; hint: string; run: () => void }

export function Palette({ items, onClose }: { items: PaletteItem[]; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const list = useMemo(() => items.filter((i) => (i.label + i.hint).toLowerCase().includes(q.toLowerCase())).slice(0, 30), [items, q]);
  return (
    <div onClick={(e) => e.target === e.currentTarget && onClose()} className="fixed inset-0 bg-black/65 z-50 flex items-start justify-center pt-20 p-4">
      <div className="bg-obsidian-850 border border-obsidian-700 rounded-xl w-full max-w-xl shadow-2xl overflow-hidden animate-panel">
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
          placeholder="Sunucuya bağlan, snippet çalıştır..."
          className="w-full p-3.5 bg-transparent border-b border-obsidian-700 text-sm text-slate-100 placeholder-slate-500 outline-none"
        />
        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {list.map((i, n) => (
            <button key={i.label + i.hint} onClick={() => { i.run(); onClose(); }} onMouseEnter={() => setIdx(n)}
              className={`w-full text-left px-3 py-2 rounded-lg flex justify-between text-xs ${n === idx ? "bg-obsidian-700" : ""}`}>
              <span className="text-slate-200">{i.label}</span><span className="text-slate-500 font-mono">{i.hint}</span>
            </button>
          ))}
          {list.length === 0 && <p className="p-3 text-xs text-slate-500">Sonuç yok</p>}
        </div>
      </div>
    </div>
  );
}
