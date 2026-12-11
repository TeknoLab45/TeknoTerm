import { useEffect, useMemo, useState } from "react";
import { Play, Plus, Save, Search, Trash2, Zap } from "lucide-react";
import type { Snippet } from "../types";
import { uid } from "../lib/api";
import { useDialogs } from "./Dialogs";
import BashEditor from "./BashEditor";

/** Ayarlar benzeri tam sayfa: solda snippet listesi (alt kenar çubuğu), sağda bash editörü. */
export default function SnippetsPage({ snippets, canRun, targetName, onChange, onRun }: {
  snippets: Snippet[];
  canRun: boolean;
  targetName: string | null;
  onChange: (s: Snippet[]) => void;
  onRun: (command: string) => void;
}) {
  const { confirm } = useDialogs();
  const [selId, setSelId] = useState<string | null>(snippets[0]?.id ?? null);
  const [name, setName] = useState("");
  const [cmd, setCmd] = useState("");
  const [q, setQ] = useState("");
  const sel = snippets.find((s) => s.id === selId) ?? null;
  const dirty = !!sel && (sel.name !== name || sel.command !== cmd);

  useEffect(() => {
    setName(sel?.name ?? "");
    setCmd(sel?.command ?? "");
    // yalnız seçim değişince yükle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selId]);

  const list = useMemo(() => snippets.filter((s) => (s.name + s.command).toLowerCase().includes(q.toLowerCase())), [snippets, q]);

  const select = async (id: string) => {
    if (id === selId) return;
    if (dirty && !(await confirm({ title: "Kaydedilmemiş değişiklik", message: "Kaydedilmemiş değişiklikler silinecek. Devam edilsin mi?", confirmLabel: "Vazgeç ve geç", danger: true }))) return;
    setSelId(id);
  };
  const add = async () => {
    if (dirty && !(await confirm({ title: "Kaydedilmemiş değişiklik", message: "Kaydedilmemiş değişiklikler silinecek. Devam edilsin mi?", confirmLabel: "Vazgeç ve geç", danger: true }))) return;
    const s: Snippet = { id: uid(), name: "Yeni snippet", command: "" };
    onChange([...snippets, s]);
    setSelId(s.id);
    setName(s.name);
    setCmd("");
  };
  const save = () => {
    if (!sel) return;
    onChange(snippets.map((s) => (s.id === sel.id ? { ...s, name: name.trim() || "Adsız", command: cmd } : s)));
  };
  const remove = async () => {
    if (!sel) return;
    const ok = await confirm({ title: "Snippet'i sil", message: <><b className="text-slate-100">{sel.name}</b> silinecek.</>, danger: true });
    if (!ok) return;
    const rest = snippets.filter((s) => s.id !== sel.id);
    onChange(rest);
    setSelId(rest[0]?.id ?? null);
  };

  return (
    <div className="flex-1 flex min-h-0">
      <aside className="w-64 shrink-0 bg-obsidian-850 border-r border-obsidian-700/80 flex flex-col">
        <div className="p-3 border-b border-obsidian-700/70 space-y-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><Zap size={11} className="text-amberwarm-400" /> Snippetler</div>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ara..." className="inp !pl-8" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {list.length === 0 && <p className="text-xs text-slate-500 p-2">{snippets.length === 0 ? "Henüz snippet yok." : "Sonuç yok."}</p>}
          {list.map((s) => (
            <button key={s.id} onClick={() => select(s.id)}
              className={`w-full text-left px-2.5 py-2 rounded-md border ${s.id === selId ? "bg-obsidian-700 border-obsidian-600" : "border-transparent hover:bg-obsidian-800"}`}>
              <div className="text-xs text-slate-200 truncate">{s.name}</div>
              <div className="text-[10px] font-mono text-slate-500 truncate">{s.command.split("\n")[0] || "(boş)"}</div>
            </button>
          ))}
        </div>
        <div className="p-3 border-t border-obsidian-700/80">
          <button onClick={add} className="w-full py-2 rounded-lg bg-gradient-to-r from-amberwarm-500 to-amberwarm-600 text-[#090A0D] font-semibold text-xs flex items-center justify-center gap-1.5">
            <Plus size={14} /> Yeni Snippet
          </button>
        </div>
      </aside>

      {sel ? (
        <section className="flex-1 min-w-0 flex flex-col p-4 gap-3">
          <div className="flex items-center gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} className="inp !w-72 font-medium" placeholder="Snippet adı" />
            {dirty && <span className="text-[10px] text-amberwarm-400">● kaydedilmedi</span>}
            <div className="flex-1" />
            <button onClick={() => onRun(cmd)} disabled={!canRun || !cmd.trim()} title={canRun ? `${targetName ?? "Oturum"} üzerinde çalıştır` : "Önce bir sunucu sekmesine bağlanın"}
              className="btn-s !px-3 !py-1.5 flex items-center gap-1.5 disabled:opacity-40"><Play size={12} /> Çalıştır{canRun && targetName ? ` · ${targetName}` : ""}</button>
            <button onClick={save} disabled={!dirty} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5 disabled:opacity-40 !border-amberwarm-500/50 !text-amberwarm-400"><Save size={12} /> Kaydet</button>
            <button onClick={remove} className="btn-s !px-2 !py-1.5 hover:!text-rose-400" title="Sil"><Trash2 size={13} /></button>
          </div>
          <BashEditor value={cmd} onChange={setCmd} onSave={save} />
          <div className="text-[10px] text-slate-500">Ctrl+S kaydeder · Tab iki boşluk ekler · Çok satırlı komutlar çalıştırmadan önce onay ister</div>
        </section>
      ) : (
        <div className="flex-1 flex items-center justify-center text-sm text-slate-500">Soldan bir snippet seçin ya da yeni ekleyin.</div>
      )}
    </div>
  );
}
