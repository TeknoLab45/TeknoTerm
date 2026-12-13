import { useEffect, useMemo, useRef, useState } from "react";
import { Checkbox, Select } from "./form";
import { ChevronDown, ChevronRight, Copy, Play, Plus, Save, Search, Square, Trash2, X, Zap } from "../lib/icons";
import type { Host, Snippet } from "../types";
import { onExecData, secretHas, sshRun, sshRunCancel, uid } from "../lib/api";
import { setSettings, useSettings } from "../lib/settings";
import { useDialogs } from "./Dialogs";
import BashEditor from "./BashEditor";
import { tj, useT } from "../lib/i18n";

/** Ayarlar benzeri tam sayfa: solda snippet listesi (alt kenar çubuğu), sağda bash editörü. */
type RunStatus = "running" | "done" | "timeout" | "cancelled" | "error" | "skipped";
interface RunCard { key: string; hostId: string; name: string; status: RunStatus; code: number | null; msg: string; out: string; t0: number; t1: number | null }
const OUT_CAP = 500_000;
const SEL_KEY = "teknoterm.runHosts";

const statusDot: Record<RunStatus, string> = {
  running: "bg-amberwarm-400 status-pulse",
  done: "bg-emerald-500",
  timeout: "bg-orange-500",
  cancelled: "bg-slate-500",
  error: "bg-rose-500",
  skipped: "bg-slate-600",
};

export default function SnippetsPage({ snippets, hosts, onChange, active }: {
  snippets: Snippet[];
  hosts: Host[];
  active: boolean;
  onChange: (s: Snippet[]) => void;
}) {
  const t = useT();
  const statusInfo = (s: RunStatus) => ({ label: t(`run.${s}`), dot: statusDot[s] });
  const { confirm } = useDialogs();
  const [selId, setSelId] = useState<string | null>(snippets[0]?.id ?? null);
  const [name, setName] = useState("");
  const [cmd, setCmd] = useState("");
  const [quick, setQuick] = useState(true);
  const [q, setQ] = useState("");
  const [runOpen, setRunOpen] = useState(false);
  const [hq, setHq] = useState("");
  const [selHosts, setSelHosts] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(SEL_KEY) || "[]"); } catch { return []; } });
  const timeoutSecs = useSettings().connection.snippetTimeout;
  const setTimeoutSecs = (n: number) => setSettings("connection", { snippetTimeout: n });
  const [cards, setCards] = useState<RunCard[]>([]);
  const [panelOpen, setPanelOpen] = useState(true);
  const [closedCards, setClosedCards] = useState<string[]>([]);
  const unlistens = useRef<Record<string, () => void>>({});
  useEffect(() => () => Object.values(unlistens.current).forEach((u) => u()), []);
  useEffect(() => { localStorage.setItem(SEL_KEY, JSON.stringify(selHosts)); }, [selHosts]);
  const [draft, setDraft] = useState<Snippet | null>(null);
  const sel = (draft && draft.id === selId ? draft : null) ?? snippets.find((s) => s.id === selId) ?? null;
  const isDraft = !!sel && draft?.id === sel.id;
  const dirty = !!sel && (isDraft || sel.name !== name || sel.command !== cmd || (sel.quick !== false) !== quick);
  const draftTouched = isDraft && (cmd.trim() !== "" || (name.trim() !== "" && name !== draft?.name));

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
    !needsConfirm() || (await confirm({ title: t("edit.unsavedTitle"), message: t("snip.discardMsg"), confirmLabel: t("snip.discardGo"), danger: true }));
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
    const s: Snippet = { id: uid(), name: t("snip.newName"), command: "", quick: false };
    setDraft(s);
    setSelId(s.id);
    setName(s.name);
    setCmd("");
    setQuick(false);
  };
  const save = () => {
    if (!sel) return;
    const fixed = { ...sel, name: name.trim() || t("snip.unnamed"), command: cmd, quick };
    if (isDraft) { onChange([...snippets, fixed]); setDraft(null); }
    else onChange(snippets.map((s) => (s.id === sel.id ? fixed : s)));
  };
  const saveRef = useRef(save);
  saveRef.current = save;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (!((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "s")) return;
      if ((e.target as HTMLElement | null)?.closest?.("[role=dialog]")) return;
      e.preventDefault();
      if (dirtyRef.current) saveRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);
  const remove = async () => {
    if (!sel) return;
    if (isDraft) { setDraft(null); setSelId(snippets[0]?.id ?? null); return; }
    const ok = await confirm({ title: t("snip.delTitle"), message: tj("snip.delMsg", { name: <b className="text-slate-100">{sel.name}</b> }), danger: true });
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
        title: t("snip.runOn", { n: targets.length }),
        message: (
          <div className="space-y-2">
            <div className="text-slate-300">{tj("snip.confirmScript", { name: <b className="text-slate-100">{name.trim() || t("snip.unnamed")}</b> })}</div>
            <div className="text-slate-400">{t("snip.confirmHosts")}</div>
            <ul className="max-h-48 overflow-auto space-y-0.5 rounded border border-obsidian-700 bg-obsidian-900 p-2">
              {targets.map((h) => (
                <li key={h.id} className="flex items-baseline gap-2 text-xs">
                  <span className="text-slate-200">{h.name}</span>
                  <span className="font-mono text-[10px] text-slate-500 truncate">{h.user}@{h.host}</span>
                </li>
              ))}
            </ul>
          </div>
        ),
        confirmLabel: t("common.run"),
      });
      if (!ok) return;
    }
    setRunOpen(false);
    setSelHosts([]);
    setPanelOpen(true);
    const now = Date.now();
    const fresh: RunCard[] = [];
    const jobs: Array<{ h: Host; key: string }> = [];
    for (const h of targets) {
      const key = uid();
      const hasCred = h.auth === "key" ? !!h.keyPath : await secretHas(h.id).catch(() => false);
      if (!hasCred) {
        fresh.push({ key, hostId: h.id, name: h.name, status: "skipped", code: null, msg: t(h.auth === "key" ? "dash.noKey" : "dash.noPw"), out: "", t0: now, t1: now });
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
  const cardText = (c: RunCard) => `# ${c.name} (${statusInfo(c.status).label}${c.code !== null ? `, ${t("run.exit", { code: c.code })}` : ""})\n${c.msg ? c.msg + "\n" : ""}${c.out}`;
  const copyAll = () => navigator.clipboard?.writeText(cards.map(cardText).join("\n\n"));
  const hostGroups = useMemo(() => {
    const m = new Map<string, Host[]>();
    hosts.filter((h) => (h.name + h.host + h.group).toLowerCase().includes(hq.toLowerCase())).forEach((h) => m.set(h.group || "Genel", [...(m.get(h.group || "Genel") ?? []), h]));
    return [...m.entries()];
  }, [hosts, hq]);
  const toggleHost = (id: string) => setSelHosts((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const fmtDur = (c: RunCard) => `${(((c.t1 ?? Date.now()) - c.t0) / 1000).toFixed(1)} ${t("run.secUnit")}`;
  const doneCount = cards.filter((c) => c.status !== "running").length;

  return (
    <div className="flex-1 flex min-h-0">
      <aside className="w-64 shrink-0 bg-obsidian-850 amb-side border-r border-obsidian-700/80 flex flex-col">
        <div className="p-3 border-b border-obsidian-700/70 space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><Zap size={11} className="text-accent" /> {t("page.snippets")}</div>
            <button onClick={add} title={t("snip.newTitle")} className="px-2 py-0.5 rounded bg-amberwarm-500 hover:bg-amberwarm-400 text-[#090A0D] text-[11px] font-semibold flex items-center gap-1"><Plus size={12} /> {t("form.new")}</button>
          </div>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("snip.search")} className="inp !pl-8" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {draft && (
            <button onClick={() => setSelId(draft.id)}
              className={`w-full text-left px-2.5 py-2 rounded-md border border-dashed border-amberwarm-500/70 bg-amberwarm-500/10 ${draft.id === selId ? "ring-1 ring-amberwarm-500/60" : ""}`}>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-200 truncate flex-1">{draft.id === selId ? (name || t("snip.unnamed")) : t("snip.newName")}</span>
                <span className="text-[9px] font-semibold uppercase tracking-wide text-accent shrink-0">{t("snip.newUnsaved")}</span>
              </div>
              <div className="text-[10px] font-mono text-slate-500 truncate">{draft.id === selId ? (cmd.split("\n")[0] || t("snip.empty")) : t("snip.empty")}</div>
            </button>
          )}
          {list.length === 0 && !draft && <p className="text-xs text-slate-500 p-2">{snippets.length === 0 ? t("snip.none") : t("common.noResults")}</p>}
          {list.map((s) => (
            <button key={s.id} onClick={() => select(s.id)}
              className={`w-full text-left px-2.5 py-2 rounded-md border ${s.id === selId ? "bg-obsidian-700 border-obsidian-600" : "border-transparent hover:bg-obsidian-800"}`}>
              <div className="text-xs text-slate-200 truncate">{s.name}</div>
              <div className="text-[10px] font-mono text-slate-500 truncate">{s.command.split("\n")[0] || t("snip.empty")}</div>
            </button>
          ))}
        </div>
      </aside>

      {sel ? (
        <section className="flex-1 min-w-0 flex flex-col p-4 gap-3">
          <div className="flex items-center gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (dirty) save(); } }} className="inp !w-72 font-medium" placeholder={t("snip.namePh")} />
            {dirty && <span className="text-[10px] text-accent">● {t("snip.unsaved")}</span>}
            <div className="flex-1" />
            <div className="relative">
              <button onClick={() => setRunOpen((v) => !v)} disabled={!cmd.trim()} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5 disabled:opacity-40">
                <Play size={12} /> {t("common.run")}{validSel.length > 0 ? ` (${validSel.length})` : ""} <ChevronDown size={11} />
              </button>
              {runOpen && (
                <>
                  <div className="fixed inset-0 z-40" onMouseDown={() => setRunOpen(false)} />
                  <div className="absolute right-0 top-9 z-50 w-80 bg-obsidian-800 border border-obsidian-600 rounded-lg shadow-pop animate-panel">
                    <div className="p-2 border-b border-obsidian-700 space-y-2">
                      <input autoFocus value={hq} onChange={(e) => setHq(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setRunOpen(false)} placeholder={t("tabs.searchHost")} className="inp !py-1.5" />
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>{t("snip.selected", { a: validSel.length, b: hosts.length })}</span>
                        <span className="flex gap-3">
                          <button className="hover:text-accent" onClick={() => setSelHosts(hosts.map((h) => h.id))}>{t("term.selectAll")}</button>
                          <button className="hover:text-accent" onClick={() => setSelHosts([])}>{t("term.clear")}</button>
                        </span>
                      </div>
                    </div>
                    <div className="max-h-64 overflow-y-auto p-1">
                      {hosts.length === 0 && <p className="p-3 text-xs text-slate-500">{t("tabs.noHosts")}</p>}
                      {hostGroups.map(([g, hs]) => (
                        <div key={g}>
                          <div className="px-2 pt-1.5 pb-0.5 text-[10px] uppercase tracking-wider text-slate-500">{g}</div>
                          {hs.map((h) => (
                            <div key={h.id} onClick={() => toggleHost(h.id)} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-obsidian-700 cursor-pointer">
                              <span onClick={(e) => e.stopPropagation()}><Checkbox checked={selHosts.includes(h.id)} onChange={() => toggleHost(h.id)} /></span>
                              <span className="text-xs text-slate-200 flex-1 truncate">{h.name}</span>
                              <span className="text-[10px] font-mono text-slate-500">{h.user}@{h.host}</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                    <div className="p-2 border-t border-obsidian-700 flex items-center gap-2">
                      <div className="text-[11px] text-slate-400 flex items-center gap-1.5">{t("snip.timeout")}
                        <Select compact value={timeoutSecs} onChange={setTimeoutSecs} options={[10, 20, 30, 60, 120].map((n) => ({ value: n, label: t("dash.sec", { n }) }))} />
                      </div>
                      <div className="flex-1" />
                      <button onClick={start} disabled={validSel.length === 0 || running} className="px-3 py-1.5 rounded-md bg-amberwarm-500 text-[#090A0D] text-xs font-semibold disabled:opacity-40">
                        {running ? t("snip.running") : t("snip.start", { n: validSel.length })}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
            <button onClick={save} disabled={!dirty} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5 disabled:!text-slate-500 disabled:!border-obsidian-700 !border-amberwarm-500/60 !text-accent"><Save size={12} /> {t("common.save")}</button>
            <button onClick={remove} className="btn-s !px-2 !py-1.5 hover:!text-danger" title={t("common.delete")}><Trash2 size={13} /></button>
          </div>
          <Checkbox checked={quick} onChange={setQuick} className="text-xs text-slate-300 w-fit">
            {t("snip.quickShow")}
            <span className="text-[10px] text-slate-500">{t("snip.quickNote")}</span>
          </Checkbox>
          <BashEditor value={cmd} onChange={setCmd} />
          <div className="text-[10px] text-slate-500">{t("snip.helpLine")}</div>
          {cards.length > 0 && (
            <div className="shrink-0 border border-obsidian-700 rounded-lg bg-obsidian-850 flex flex-col" style={{ maxHeight: panelOpen ? "45%" : undefined }}>
              <div className="flex items-center gap-2 px-3 py-1.5 text-xs">
                <button onClick={() => setPanelOpen((v) => !v)} className="flex items-center gap-1 text-slate-300 font-medium">
                  {panelOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />} {t("snip.results")}
                </button>
                <span className="text-slate-500">{t("snip.doneCount", { a: doneCount, b: cards.length })}</span>
                <div className="flex-1" />
                {running && <button onClick={cancelAll} className="btn-s flex items-center gap-1 hover:!text-danger"><Square size={11} /> {t("snip.cancelAll")}</button>}
                <button onClick={copyAll} className="btn-s flex items-center gap-1"><Copy size={11} /> {t("snip.copyAll")}</button>
                <button onClick={() => setCards([])} disabled={running} className="btn-s disabled:opacity-40" title={t("term.clear")}><X size={11} /></button>
              </div>
              {panelOpen && (
                <div className="overflow-y-auto p-2 pt-0 space-y-1.5">
                  {cards.map((c) => {
                    const closed = closedCards.includes(c.key);
                    const info = statusInfo(c.status);
                    return (
                      <div key={c.key} className="rounded-md border border-obsidian-700 bg-obsidian-900">
                        <div className="flex items-center gap-2 px-2.5 py-1.5 text-xs">
                          {c.out ? (
                            <button onClick={() => setClosedCards((x) => (closed ? x.filter((k) => k !== c.key) : [...x, c.key]))} className="text-slate-500">
                              {closed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                            </button>
                          ) : <span className="w-[13px] shrink-0" />}
                          <span className={`w-2 h-2 rounded-full ${info.dot}`} />
                          <span className="text-slate-200 font-medium">{c.name}</span>
                          <span className="text-slate-500">{info.label}{c.code !== null ? ` · ${t("run.exit", { code: c.code })}` : ""}{c.status !== "skipped" ? ` · ${fmtDur(c)}` : ""}</span>
                          {!c.out && c.status !== "running" && <span className="text-[10px] text-slate-500 italic">{t("snip.noOutput")}</span>}
                          {c.msg && <span className={`truncate ${c.status === "error" ? "text-danger" : "text-slate-500"}`}>{c.msg}</span>}
                          <div className="flex-1" />
                          {c.status === "running" && <button onClick={() => sshRunCancel(c.key)} className="text-slate-400 hover:text-danger" title={t("snip.cancel")}><Square size={12} /></button>}
                          {c.out && <button onClick={() => navigator.clipboard?.writeText(c.out)} className="text-slate-500 hover:text-slate-200" title={t("snip.copyOut")}><Copy size={12} /></button>}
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
        <div className="flex-1 flex items-center justify-center text-sm text-slate-500">{t("snip.pick")}</div>
      )}
    </div>
  );
}
