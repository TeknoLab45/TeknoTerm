import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Copy, Play, Plus, Save, Search, Square, Trash2, X, Zap } from "../lib/icons";
import type { Host, Snippet } from "../types";
import { onExecData, secretHas, sshRun, sshRunCancel, uid } from "../lib/api";
import { useDialogs } from "./Dialogs";
import BashEditor from "./BashEditor";

/** Ayarlar benzeri tam sayfa: solda snippet listesi (alt kenar çubuğu), sağda bash editörü. */
type RunStatus = "running" | "done" | "timeout" | "cancelled" | "error" | "skipped";
interface RunCard { key: string; hostId: string; name: string; status: RunStatus; code: number | null; msg: string; out: string; t0: number; t1: number | null }
const OUT_CAP = 500_000;
const SEL_KEY = "teknoterm.runHosts";
const TO_KEY = "teknoterm.runTimeout";

const statusInfo: Record<RunStatus, { label: string; dot: string }> = {
  running: { label: "çalışıyor", dot: "bg-amberwarm-400 status-pulse" },
  done: { label: "bitti", dot: "bg-emerald-500" },
  timeout: { label: "zaman aşımı", dot: "bg-orange-500" },
  cancelled: { label: "iptal edildi", dot: "bg-slate-500" },
  error: { label: "hata", dot: "bg-rose-500" },
  skipped: { label: "atlandı", dot: "bg-slate-600" },
};

export default function SnippetsPage({ snippets, hosts, onChange }: {
  snippets: Snippet[];
  hosts: Host[];
  onChange: (s: Snippet[]) => void;
}) {
  const { confirm } = useDialogs();
  const [selId, setSelId] = useState<string | null>(snippets[0]?.id ?? null);
  const [name, setName] = useState("");
  const [cmd, setCmd] = useState("");
  const [quick, setQuick] = useState(true);
  const [q, setQ] = useState("");
  const [runOpen, setRunOpen] = useState(false);
  const [hq, setHq] = useState("");
  const [selHosts, setSelHosts] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(SEL_KEY) || "[]"); } catch { return []; } });
  const [timeoutSecs, setTimeoutSecs] = useState<number>(() => Number(localStorage.getItem(TO_KEY)) || 30);
  const [cards, setCards] = useState<RunCard[]>([]);
  const [panelOpen, setPanelOpen] = useState(true);
  const [closedCards, setClosedCards] = useState<string[]>([]);
  const unlistens = useRef<Record<string, () => void>>({});
  useEffect(() => () => Object.values(unlistens.current).forEach((u) => u()), []);
  useEffect(() => { localStorage.setItem(SEL_KEY, JSON.stringify(selHosts)); }, [selHosts]);
  useEffect(() => { localStorage.setItem(TO_KEY, String(timeoutSecs)); }, [timeoutSecs]);
  const [draft, setDraft] = useState<Snippet | null>(null);
  const sel = (draft && draft.id === selId ? draft : null) ?? snippets.find((s) => s.id === selId) ?? null;
  const isDraft = !!sel && draft?.id === sel.id;
  const dirty = !!sel && (isDraft || sel.name !== name || sel.command !== cmd || (sel.quick !== false) !== quick);
  const draftTouched = isDraft && (cmd.trim() !== "" || (name.trim() !== "" && name !== "Yeni snippet"));

  useEffect(() => {
    setName(sel?.name ?? "");
    setCmd(sel?.command ?? "");
    setQuick(sel ? sel.quick !== false : true);
    // yalnız seçim değişince yükle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selId]);

  const list = useMemo(() => snippets.filter((s) => (s.name + s.command).toLowerCase().includes(q.toLowerCase())), [snippets, q]);

  const needsConfirm = () => (isDraft ? draftTouched : dirty);
  const leave = async () =>
    !needsConfirm() || (await confirm({ title: "Kaydedilmemiş değişiklik", message: "Kaydedilmemiş değişiklikler silinecek. Devam edilsin mi?", confirmLabel: "Vazgeç ve geç", danger: true }));
  const select = async (id: string) => {
    if (id === selId) return;
    if (!(await leave())) return;
    setDraft(null);
    setSelId(id);
  };
  /** Yeni snippet taslak olarak açılır; Kaydet'e basılana kadar listeye eklenmez. */
  const add = async () => {
    if (isDraft) return;
    if (!(await leave())) return;
    const s: Snippet = { id: uid(), name: "Yeni snippet", command: "", quick: false };
    setDraft(s);
    setSelId(s.id);
    setName(s.name);
    setCmd("");
    setQuick(false);
  };
  const save = () => {
    if (!sel) return;
    const fixed = { ...sel, name: name.trim() || "Adsız", command: cmd, quick };
    if (isDraft) { onChange([...snippets, fixed]); setDraft(null); }
    else onChange(snippets.map((s) => (s.id === sel.id ? fixed : s)));
  };
  const remove = async () => {
    if (!sel) return;
    if (isDraft) { setDraft(null); setSelId(snippets[0]?.id ?? null); return; }
    const ok = await confirm({ title: "Snippet'i sil", message: <><b className="text-slate-100">{sel.name}</b> silinecek.</>, danger: true });
    if (!ok) return;
    const rest = snippets.filter((s) => s.id !== sel.id);
    onChange(rest);
    setSelId(rest[0]?.id ?? null);
  };

  const patch = (key: string, f: (c: RunCard) => Partial<RunCard>) =>
    setCards((cs) => cs.map((c) => (c.key === key ? { ...c, ...f(c) } : c)));
  const running = cards.some((c) => c.status === "running");
  const validSel = selHosts.filter((id) => hosts.some((h) => h.id === id));

  const start = async () => {
    const command = cmd.replace(/\r\n/g, "\n").replace(/\n+$/, "");
    if (!command.trim() || validSel.length === 0) return;
    const targets = hosts.filter((h) => validSel.includes(h.id));
    const lines = command.split("\n").length;
    if (lines > 1 || targets.length > 3) {
      const ok = await confirm({
        title: `${targets.length} sunucuda çalıştırılsın mı?`,
        message: (
          <div className="space-y-2">
            <div className="text-slate-400">{targets.map((h) => h.name).join(", ")}</div>
            <pre className="font-mono text-[11px] bg-obsidian-900 border border-obsidian-700 rounded p-2 max-h-48 overflow-auto whitespace-pre-wrap">{command}</pre>
          </div>
        ),
        confirmLabel: "Çalıştır",
      });
      if (!ok) return;
    }
    setRunOpen(false);
    setPanelOpen(true);
    const now = Date.now();
    const fresh: RunCard[] = [];
    const jobs: Array<{ h: Host; key: string }> = [];
    for (const h of targets) {
      const key = uid();
      const hasCred = h.auth === "key" ? !!h.keyPath : await secretHas(h.id).catch(() => false);
      if (!hasCred) {
        fresh.push({ key, hostId: h.id, name: h.name, status: "skipped", code: null, msg: h.auth === "key" ? "SSH anahtar yolu yok" : "Parola kayıtlı değil", out: "", t0: now, t1: now });
      } else {
        fresh.push({ key, hostId: h.id, name: h.name, status: "running", code: null, msg: "", out: "", t0: now, t1: null });
        jobs.push({ h, key });
      }
    }
    setCards(fresh);
    setClosedCards([]);
    for (const { h, key } of jobs) {
      const dec = new TextDecoder();
      onExecData(key, (b) => patch(key, (c) => ({ out: (c.out + dec.decode(b, { stream: true })).slice(-OUT_CAP) }))).then((u) => { unlistens.current[key] = u; });
      sshRun(key, h, command, timeoutSecs)
        .then((r) => patch(key, () => ({ status: r.status, code: r.exitCode, t1: Date.now() })))
        .catch((e) => patch(key, () => ({ status: "error", msg: String(e), t1: Date.now() })))
        .finally(() => setTimeout(() => { unlistens.current[key]?.(); delete unlistens.current[key]; }, 300));
    }
  };
  const cancelAll = () => cards.filter((c) => c.status === "running").forEach((c) => sshRunCancel(c.key));
  const cardText = (c: RunCard) => `# ${c.name} (${statusInfo[c.status].label}${c.code !== null ? `, çıkış ${c.code}` : ""})\n${c.msg ? c.msg + "\n" : ""}${c.out}`;
  const copyAll = () => navigator.clipboard?.writeText(cards.map(cardText).join("\n\n"));
  const hostGroups = useMemo(() => {
    const m = new Map<string, Host[]>();
    hosts.filter((h) => (h.name + h.host + h.group).toLowerCase().includes(hq.toLowerCase())).forEach((h) => m.set(h.group || "Genel", [...(m.get(h.group || "Genel") ?? []), h]));
    return [...m.entries()];
  }, [hosts, hq]);
  const toggleHost = (id: string) => setSelHosts((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const fmtDur = (c: RunCard) => `${(((c.t1 ?? Date.now()) - c.t0) / 1000).toFixed(1)} sn`;
  const doneCount = cards.filter((c) => c.status !== "running").length;

  return (
    <div className="flex-1 flex min-h-0">
      <aside className="w-64 shrink-0 bg-obsidian-850 border-r border-obsidian-700/80 flex flex-col">
        <div className="p-3 border-b border-obsidian-700/70 space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><Zap size={11} className="text-accent" /> Snippetler</div>
            <button onClick={add} title="Yeni snippet" className="btn-s !py-0.5 flex items-center gap-1"><Plus size={12} /> Yeni</button>
          </div>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ara..." className="inp !pl-8" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {draft && (
            <button onClick={() => setSelId(draft.id)}
              className={`w-full text-left px-2.5 py-2 rounded-md border border-dashed border-amberwarm-500/70 bg-amberwarm-500/10 ${draft.id === selId ? "ring-1 ring-amberwarm-500/60" : ""}`}>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-200 truncate flex-1">{draft.id === selId ? (name || "Adsız") : "Yeni snippet"}</span>
                <span className="text-[9px] font-semibold uppercase tracking-wide text-accent shrink-0">Yeni · kaydedilmedi</span>
              </div>
              <div className="text-[10px] font-mono text-slate-500 truncate">{draft.id === selId ? (cmd.split("\n")[0] || "(boş)") : "(boş)"}</div>
            </button>
          )}
          {list.length === 0 && !draft && <p className="text-xs text-slate-500 p-2">{snippets.length === 0 ? "Henüz snippet yok." : "Sonuç yok."}</p>}
          {list.map((s) => (
            <button key={s.id} onClick={() => select(s.id)}
              className={`w-full text-left px-2.5 py-2 rounded-md border ${s.id === selId ? "bg-obsidian-700 border-obsidian-600" : "border-transparent hover:bg-obsidian-800"}`}>
              <div className="text-xs text-slate-200 truncate">{s.name}</div>
              <div className="text-[10px] font-mono text-slate-500 truncate">{s.command.split("\n")[0] || "(boş)"}</div>
            </button>
          ))}
        </div>
      </aside>

      {sel ? (
        <section className="flex-1 min-w-0 flex flex-col p-4 gap-3">
          <div className="flex items-center gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} className="inp !w-72 font-medium" placeholder="Snippet adı" />
            {dirty && <span className="text-[10px] text-accent">● kaydedilmedi</span>}
            <div className="flex-1" />
            <div className="relative">
              <button onClick={() => setRunOpen((v) => !v)} disabled={!cmd.trim()} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5 disabled:opacity-40">
                <Play size={12} /> Çalıştır{validSel.length > 0 ? ` (${validSel.length})` : ""} <ChevronDown size={11} />
              </button>
              {runOpen && (
                <>
                  <div className="fixed inset-0 z-40" onMouseDown={() => setRunOpen(false)} />
                  <div className="absolute right-0 top-9 z-50 w-80 bg-obsidian-800 border border-obsidian-600 rounded-lg shadow-pop animate-panel">
                    <div className="p-2 border-b border-obsidian-700 space-y-2">
                      <input autoFocus value={hq} onChange={(e) => setHq(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setRunOpen(false)} placeholder="Sunucu ara..." className="inp !py-1.5" />
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>{validSel.length}/{hosts.length} seçili</span>
                        <span className="flex gap-3">
                          <button className="hover:text-accent" onClick={() => setSelHosts(hosts.map((h) => h.id))}>Tümünü seç</button>
                          <button className="hover:text-accent" onClick={() => setSelHosts([])}>Temizle</button>
                        </span>
                      </div>
                    </div>
                    <div className="max-h-64 overflow-y-auto p-1">
                      {hosts.length === 0 && <p className="p-3 text-xs text-slate-500">Kayıtlı sunucu yok</p>}
                      {hostGroups.map(([g, hs]) => (
                        <div key={g}>
                          <div className="px-2 pt-1.5 pb-0.5 text-[10px] uppercase tracking-wider text-slate-500">{g}</div>
                          {hs.map((h) => (
                            <label key={h.id} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-obsidian-700 cursor-pointer">
                              <input type="checkbox" className="accent-amber-500" checked={selHosts.includes(h.id)} onChange={() => toggleHost(h.id)} />
                              <span className="text-xs text-slate-200 flex-1 truncate">{h.name}</span>
                              <span className="text-[10px] font-mono text-slate-500">{h.user}@{h.host}</span>
                            </label>
                          ))}
                        </div>
                      ))}
                    </div>
                    <div className="p-2 border-t border-obsidian-700 flex items-center gap-2">
                      <label className="text-[11px] text-slate-400 flex items-center gap-1.5">Zaman aşımı
                        <select value={timeoutSecs} onChange={(e) => setTimeoutSecs(Number(e.target.value))} className="bg-obsidian-900 border border-obsidian-700 rounded px-1 py-0.5 text-slate-200">
                          {[10, 20, 30, 60, 120].map((n) => <option key={n} value={n}>{n} sn</option>)}
                        </select>
                      </label>
                      <div className="flex-1" />
                      <button onClick={start} disabled={validSel.length === 0 || running} className="px-3 py-1.5 rounded-md bg-amberwarm-500 text-[#090A0D] text-xs font-semibold disabled:opacity-40">
                        {running ? "Çalışıyor..." : `Başlat (${validSel.length})`}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
            <button onClick={save} disabled={!dirty} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5 disabled:!text-slate-500 disabled:!border-obsidian-700 !border-amberwarm-500/60 !text-accent"><Save size={12} /> Kaydet</button>
            <button onClick={remove} className="btn-s !px-2 !py-1.5 hover:!text-danger" title="Sil"><Trash2 size={13} /></button>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none w-fit">
            <input type="checkbox" className="accent-amber-500" checked={quick} onChange={(e) => setQuick(e.target.checked)} />
            Terminal altındaki hızlı çubukta göster
            <span className="text-[10px] text-slate-500">(Kaydet ile geçerli olur; çubuk en çok 8 snippet gösterir)</span>
          </label>
          <BashEditor value={cmd} onChange={setCmd} onSave={save} />
          <div className="text-[10px] text-slate-500">Ctrl+S kaydeder · Tab iki boşluk ekler · Çalıştır: seçili sunucularda ayrı bağlantıyla, terminal sekmelerinden bağımsız çalışır</div>
          {cards.length > 0 && (
            <div className="shrink-0 border border-obsidian-700 rounded-lg bg-obsidian-850 flex flex-col" style={{ maxHeight: panelOpen ? "45%" : undefined }}>
              <div className="flex items-center gap-2 px-3 py-1.5 text-xs">
                <button onClick={() => setPanelOpen((v) => !v)} className="flex items-center gap-1 text-slate-300 font-medium">
                  {panelOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />} Sonuçlar
                </button>
                <span className="text-slate-500">{doneCount}/{cards.length} bitti</span>
                <div className="flex-1" />
                {running && <button onClick={cancelAll} className="btn-s flex items-center gap-1 hover:!text-danger"><Square size={11} /> Hepsini iptal et</button>}
                <button onClick={copyAll} className="btn-s flex items-center gap-1"><Copy size={11} /> Hepsini kopyala</button>
                <button onClick={() => setCards([])} disabled={running} className="btn-s disabled:opacity-40" title="Temizle"><X size={11} /></button>
              </div>
              {panelOpen && (
                <div className="overflow-y-auto p-2 pt-0 space-y-1.5">
                  {cards.map((c) => {
                    const closed = closedCards.includes(c.key);
                    const info = statusInfo[c.status];
                    return (
                      <div key={c.key} className="rounded-md border border-obsidian-700 bg-obsidian-900">
                        <div className="flex items-center gap-2 px-2.5 py-1.5 text-xs">
                          <button onClick={() => setClosedCards((x) => (closed ? x.filter((k) => k !== c.key) : [...x, c.key]))} className="text-slate-500">
                            {closed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                          </button>
                          <span className={`w-2 h-2 rounded-full ${info.dot}`} />
                          <span className="text-slate-200 font-medium">{c.name}</span>
                          <span className="text-slate-500">{info.label}{c.code !== null ? ` · çıkış ${c.code}` : ""}{c.status !== "skipped" ? ` · ${fmtDur(c)}` : ""}</span>
                          {c.msg && <span className={`truncate ${c.status === "error" ? "text-danger" : "text-slate-500"}`}>{c.msg}</span>}
                          <div className="flex-1" />
                          {c.status === "running" && <button onClick={() => sshRunCancel(c.key)} className="text-slate-400 hover:text-danger" title="İptal et"><Square size={12} /></button>}
                          <button onClick={() => navigator.clipboard?.writeText(c.out)} className="text-slate-500 hover:text-slate-200" title="Çıktıyı kopyala"><Copy size={12} /></button>
                        </div>
                        {!closed && c.out && <pre className="selectable px-3 pb-2 font-mono text-[11.5px] leading-[1.35] text-slate-300 whitespace-pre-wrap break-all max-h-56 overflow-auto">{c.out}</pre>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        <div className="flex-1 flex items-center justify-center text-sm text-slate-500">Soldan bir snippet seçin ya da yeni ekleyin.</div>
      )}
    </div>
  );
}
