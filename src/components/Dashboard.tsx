import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, LayoutGrid, List, Rows3, Server } from "lucide-react";
import type { Host } from "../types";
import { monitorStart, monitorStop, onMonData, onMonErr, secretHas, uid } from "../lib/api";

const SEL_KEY = "teknoterm.dashHosts";
const INT_KEY = "teknoterm.dashInterval";
const VIEW_KEY = "teknoterm.dashView";
type View = "cards" | "list" | "compact";
const HIST = 60;

interface HostState {
  state: "connecting" | "online" | "error" | "nocred";
  msg: string;
  cpu: number | null;
  ramUsed: number; ramTotal: number;
  diskUsed: number; diskTotal: number; diskPct: number;
  rx: number | null; tx: number | null; // bayt/sn
  load: string; cores: number; uptime: string; os: string; ping: number;
  cpuH: number[]; ramH: number[]; rxH: number[]; txH: number[];
}
const empty = (): HostState => ({
  state: "connecting", msg: "", cpu: null, ramUsed: 0, ramTotal: 0, diskUsed: 0, diskTotal: 0, diskPct: 0,
  rx: null, tx: null, load: "", cores: 0, uptime: "", os: "", ping: 0, cpuH: [], ramH: [], rxH: [], txH: [],
});
const push = (a: number[], v: number) => [...a, v].slice(-HIST);

const fmtBytes = (n: number) => {
  const u = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n >= 100 || i === 0 ? n.toFixed(0) : n.toFixed(1)} ${u[i]}`;
};
const fmtMb = (mb: number) => (mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`);
const level = (p: number) => (p >= 85 ? "bg-rose-500" : p >= 65 ? "bg-amberwarm-500" : "bg-emerald-500");
const levelText = (p: number) => (p >= 85 ? "text-rose-500" : p >= 65 ? "text-amberwarm-500" : "text-emerald-500");

function Spark({ data, max, color }: { data: number[]; max?: number; color: string }) {
  const w = 120, h = 28;
  if (data.length < 2) return <div style={{ width: w, height: h }} />;
  const m = Math.max(max ?? 0, ...data, 1e-9);
  const pts = data.map((v, i) => `${((i / (HIST - 1)) * w).toFixed(1)},${(h - (v / m) * (h - 2) - 1).toFixed(1)}`);
  return (
    <svg width={w} height={h} className="shrink-0">
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function Bar({ pct }: { pct: number }) {
  return (
    <div className="h-1.5 rounded-full bg-obsidian-700 overflow-hidden">
      <div className={`h-full rounded-full transition-all duration-500 ${level(pct)}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}

/** Tüm (ya da seçili) sunucuların canlı kaynak durumu. Yalnız bu bileşen takılıyken izleme çalışır. */
export default function Dashboard({ hosts }: { hosts: Host[] }) {
  const [sel, setSel] = useState<string[] | null>(() => { try { const v = localStorage.getItem(SEL_KEY); return v ? JSON.parse(v) : null; } catch { return null; } });
  const [interval, setIntervalSec] = useState<number>(() => Number(localStorage.getItem(INT_KEY)) || 3);
  const [view, setView] = useState<View>(() => (["cards", "list", "compact"].includes(localStorage.getItem(VIEW_KEY) || "") ? (localStorage.getItem(VIEW_KEY) as View) : "cards"));
  useEffect(() => { localStorage.setItem(VIEW_KEY, view); }, [view]);
  const [data, setData] = useState<Record<string, HostState>>({});
  const [menu, setMenu] = useState(false);
  const [hq, setHq] = useState("");
  const prev = useRef<Record<string, { cpu: number[]; rx: number; tx: number; t: number }>>({});

  const selected = useMemo(() => hosts.filter((h) => (sel === null ? true : sel.includes(h.id))), [hosts, sel]);
  const selKey = selected.map((h) => h.id).join(",") + "|" + interval;
  useEffect(() => { if (sel) localStorage.setItem(SEL_KEY, JSON.stringify(sel)); }, [sel]);
  useEffect(() => { localStorage.setItem(INT_KEY, String(interval)); }, [interval]);

  useEffect(() => {
    let dead = false;
    const stops: Array<() => void> = [];
    const set = (id: string, f: (s: HostState) => Partial<HostState>) =>
      setData((d) => ({ ...d, [id]: { ...(d[id] ?? empty()), ...f(d[id] ?? empty()) } }));

    selected.forEach(async (h) => {
      const hasCred = h.auth === "key" ? !!h.keyPath : await secretHas(h.id).catch(() => false);
      if (dead) return;
      if (!hasCred) { set(h.id, () => ({ state: "nocred", msg: h.auth === "key" ? "SSH anahtar yolu yok" : "Parola kayıtlı değil" })); return; }
      const key = uid();
      const un1 = await onMonData(key, ({ out, ms }) => {
        const L = out.trim().split("\n");
        if (L.length < 5) return;
        const cpuNow = L[0].trim().split(/\s+/).slice(1).map(Number);
        const [rxN, txN] = (L[4] ?? "0 0").trim().split(/\s+/).map(Number);
        const t = Date.now();
        const p = prev.current[h.id];
        let cpu: number | null = null, rx: number | null = null, tx: number | null = null;
        if (p) {
          const total = cpuNow.reduce((a, b) => a + b, 0) - p.cpu.reduce((a, b) => a + b, 0);
          const idle = (cpuNow[3] + (cpuNow[4] || 0)) - (p.cpu[3] + (p.cpu[4] || 0));
          if (total > 0) cpu = Math.max(0, Math.min(100, (1 - idle / total) * 100));
          const dt = (t - p.t) / 1000;
          if (dt > 0 && rxN >= p.rx && txN >= p.tx) { rx = (rxN - p.rx) / dt; tx = (txN - p.tx) / dt; }
        }
        prev.current[h.id] = { cpu: cpuNow, rx: rxN, tx: txN, t };
        const [ru, rt] = (L[2] ?? "0 0").trim().split(/\s+/).map(Number);
        const [du, dtot, dpct] = (L[3] ?? "0 0 0%").trim().split(/\s+/);
        set(h.id, (s) => ({
          state: "online", msg: "",
          cpu: cpu ?? s.cpu, ramUsed: ru, ramTotal: rt,
          diskUsed: Number(du) / 1024, diskTotal: Number(dtot) / 1024, diskPct: parseInt(dpct) || 0,
          rx: rx ?? s.rx, tx: tx ?? s.tx,
          load: (L[1] ?? "").split(" ").slice(0, 3).join(" "), cores: Number(L[5]) || 0,
          uptime: (L[6] ?? "").replace(/^up\s+/, ""), os: L[7] ?? "", ping: ms,
          cpuH: cpu !== null ? push(s.cpuH, cpu) : s.cpuH,
          ramH: rt ? push(s.ramH, (ru / rt) * 100) : s.ramH,
          rxH: rx !== null ? push(s.rxH, rx) : s.rxH,
          txH: tx !== null ? push(s.txH, tx) : s.txH,
        }));
      });
      const un2 = await onMonErr(key, (msg) => { delete prev.current[h.id]; set(h.id, () => ({ state: "error", msg })); });
      stops.push(un1, un2, () => monitorStop(key));
      if (dead) { stops.forEach((f) => f()); return; }
      set(h.id, () => ({ state: "connecting", msg: "" }));
      monitorStart(key, h, interval * 1000).catch((e) => set(h.id, () => ({ state: "error", msg: String(e) })));
    });
    return () => { dead = true; stops.forEach((f) => f()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selKey]);

  const online = selected.filter((h) => data[h.id]?.state === "online");
  const cpus = online.map((h) => data[h.id].cpu).filter((x): x is number => x !== null);
  const avgCpu = cpus.length ? cpus.reduce((a, b) => a + b, 0) / cpus.length : null;
  const totRx = online.reduce((a, h) => a + (data[h.id].rx ?? 0), 0);
  const totTx = online.reduce((a, h) => a + (data[h.id].tx ?? 0), 0);
  const toggle = (id: string) => setSel((s) => { const cur = s ?? hosts.map((h) => h.id); return cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]; });
  const groups = useMemo(() => {
    const m = new Map<string, Host[]>();
    hosts.filter((h) => (h.name + h.host + h.group).toLowerCase().includes(hq.toLowerCase())).forEach((h) => m.set(h.group || "Genel", [...(m.get(h.group || "Genel") ?? []), h]));
    return [...m.entries()];
  }, [hosts, hq]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-5">
      <div className="flex items-center gap-3 mb-4">
        <h1 className="text-sm font-semibold text-slate-100">Dashboard</h1>
        <span className="text-[11px] text-slate-500">canlı · {interval} sn · yalnız bu sayfa açıkken güncellenir</span>
        <div className="flex-1" />
        <div className="flex items-center rounded-md border border-obsidian-700 overflow-hidden">
          {([["cards", "Kartlar", LayoutGrid], ["list", "Liste", List], ["compact", "Kompakt", Rows3]] as const).map(([v, label, Icon]) => (
            <button key={v} onClick={() => setView(v)} title={label}
              className={`h-7 px-2.5 flex items-center gap-1.5 text-[11px] ${view === v ? "bg-obsidian-700 text-amberwarm-400" : "bg-obsidian-850 text-slate-400 hover:bg-obsidian-800"}`}>
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>
        <label className="text-[11px] text-slate-400 flex items-center gap-1.5">Yenileme
          <select value={interval} onChange={(e) => setIntervalSec(Number(e.target.value))} className="bg-obsidian-900 border border-obsidian-700 rounded px-1 py-0.5 text-slate-200">
            {[2, 3, 5, 10, 30].map((n) => <option key={n} value={n}>{n} sn</option>)}
          </select>
        </label>
        <div className="relative">
          <button onClick={() => setMenu((v) => !v)} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5"><Server size={12} /> Sunucular ({selected.length}/{hosts.length}) <ChevronDown size={11} /></button>
          {menu && (
            <>
              <div className="fixed inset-0 z-40" onMouseDown={() => setMenu(false)} />
              <div className="absolute right-0 top-9 z-50 w-80 bg-obsidian-800 border border-obsidian-600 rounded-lg shadow-2xl animate-panel">
                <div className="p-2 border-b border-obsidian-700 space-y-2">
                  <input autoFocus value={hq} onChange={(e) => setHq(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setMenu(false)} placeholder="Sunucu ara..." className="inp !py-1.5" />
                  <div className="flex gap-3 text-[11px] text-slate-400">
                    <button className="hover:text-amberwarm-400" onClick={() => setSel(hosts.map((h) => h.id))}>Tümünü seç</button>
                    <button className="hover:text-amberwarm-400" onClick={() => setSel([])}>Temizle</button>
                  </div>
                </div>
                <div className="max-h-72 overflow-y-auto p-1">
                  {groups.map(([g, hs]) => (
                    <div key={g}>
                      <div className="px-2 pt-1.5 pb-0.5 text-[10px] uppercase tracking-wider text-slate-500">{g}</div>
                      {hs.map((h) => (
                        <label key={h.id} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-obsidian-700 cursor-pointer">
                          <input type="checkbox" className="accent-amber-500" checked={selected.some((x) => x.id === h.id)} onChange={() => toggle(h.id)} />
                          <span className="text-xs text-slate-200 flex-1 truncate">{h.name}</span>
                          <span className="text-[10px] font-mono text-slate-500">{h.user}@{h.host}</span>
                        </label>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        {[
          ["Çevrimiçi", `${online.length} / ${selected.length}`],
          ["Ortalama CPU", avgCpu === null ? "–" : `%${avgCpu.toFixed(0)}`],
          ["Toplam Download", `${fmtBytes(totRx)}/sn`],
          ["Toplam Upload", `${fmtBytes(totTx)}/sn`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-obsidian-700 bg-obsidian-850 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">{k}</div>
            <div className="text-lg font-semibold text-slate-100 font-mono">{v}</div>
          </div>
        ))}
      </div>

      {hosts.length === 0 && <p className="text-sm text-slate-500">Kayıtlı sunucu yok. Soldan "Yeni Sunucu Ekle" ile ekleyin.</p>}
      {hosts.length > 0 && selected.length === 0 && <p className="text-sm text-slate-500">Sunucu seçilmedi. Sağ üstteki "Sunucular" listesinden seçin.</p>}

      {view === "list" && (
        <div className="rounded-lg border border-obsidian-700 bg-obsidian-850 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wider text-slate-500 border-b border-obsidian-700">
                {["Sunucu", "CPU", "RAM", "Disk", "Download", "Upload", "Yük", "Uptime", "Ping"].map((c) => <th key={c} className="px-3 py-2 font-semibold whitespace-nowrap">{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {selected.map((h) => {
                const s = data[h.id] ?? empty();
                const on = s.state === "online";
                const ramPct = s.ramTotal ? (s.ramUsed / s.ramTotal) * 100 : 0;
                const dot = on ? "bg-emerald-500" : s.state === "connecting" ? "bg-amberwarm-400 status-pulse" : s.state === "error" ? "bg-rose-500" : "bg-slate-600";
                const pc = (p: number | null, extra = "") => (
                  <div className="flex items-center gap-2 min-w-[110px]">
                    <div className="flex-1"><Bar pct={p ?? 0} /></div>
                    <span className={`font-mono w-14 text-right ${p === null ? "text-slate-500" : levelText(p)}`}>{p === null ? "–" : `%${p.toFixed(0)}`}{extra}</span>
                  </div>
                );
                return (
                  <tr key={h.id} className="border-b border-obsidian-700/60 last:border-0">
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
                        <div className="min-w-0">
                          <div className="text-slate-100 font-medium whitespace-nowrap">{h.name}</div>
                          <div className="text-[10px] font-mono text-slate-500 whitespace-nowrap">{on ? (s.os || `${h.user}@${h.host}`) : s.state === "connecting" ? "Bağlanılıyor..." : s.msg}</div>
                        </div>
                      </div>
                    </td>
                    {on ? (
                      <>
                        <td className="px-3 py-2">{pc(s.cpu)}</td>
                        <td className="px-3 py-2" title={`${fmtMb(s.ramUsed)} / ${fmtMb(s.ramTotal)}`}>{pc(ramPct)}</td>
                        <td className="px-3 py-2" title={`${fmtMb(Math.round(s.diskUsed))} / ${fmtMb(Math.round(s.diskTotal))}`}>{pc(s.diskPct)}</td>
                        <td className="px-3 py-2 font-mono text-slate-200 whitespace-nowrap">{s.rx === null ? "–" : `${fmtBytes(s.rx)}/sn`}</td>
                        <td className="px-3 py-2 font-mono text-slate-200 whitespace-nowrap">{s.tx === null ? "–" : `${fmtBytes(s.tx)}/sn`}</td>
                        <td className="px-3 py-2 font-mono text-slate-300 whitespace-nowrap">{s.load || "–"}</td>
                        <td className="px-3 py-2 text-slate-300 whitespace-nowrap">{s.uptime || "–"}</td>
                        <td className="px-3 py-2 font-mono text-slate-500 whitespace-nowrap">{s.ping} ms</td>
                      </>
                    ) : <td colSpan={8} className="px-3 py-2 text-slate-500">{s.state === "error" ? "Hata (5 sn sonra yeniden denenir)" : ""}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {view === "compact" && (
        <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }}>
          {selected.map((h) => {
            const s = data[h.id] ?? empty();
            const on = s.state === "online";
            const ramPct = s.ramTotal ? (s.ramUsed / s.ramTotal) * 100 : 0;
            const dot = on ? "bg-emerald-500" : s.state === "connecting" ? "bg-amberwarm-400 status-pulse" : s.state === "error" ? "bg-rose-500" : "bg-slate-600";
            return (
              <div key={h.id} className="rounded-lg border border-obsidian-700 bg-obsidian-850 p-2.5 space-y-1.5" title={s.state === "online" ? undefined : s.msg}>
                <div className="flex items-center gap-2"><span className={`w-2 h-2 rounded-full ${dot}`} /><span className="text-xs font-medium text-slate-100 truncate flex-1">{h.name}</span>{on && <span className="text-[10px] font-mono text-slate-500">{s.ping} ms</span>}</div>
                {on ? (
                  <>
                    {([["CPU", s.cpu], ["RAM", ramPct], ["Disk", s.diskPct]] as const).map(([k, v]) => (
                      <div key={k} className="flex items-center gap-2 text-[10px]">
                        <span className="w-8 text-slate-500">{k}</span>
                        <div className="flex-1"><Bar pct={v ?? 0} /></div>
                        <span className={`w-9 text-right font-mono ${v === null ? "text-slate-500" : levelText(v)}`}>{v === null ? "–" : `%${v.toFixed(0)}`}</span>
                      </div>
                    ))}
                    <div className="flex justify-between text-[10px] font-mono text-slate-400">
                      <span title="Download">↓ {s.rx === null ? "–" : fmtBytes(s.rx)}</span>
                      <span title="Upload">↑ {s.tx === null ? "–" : fmtBytes(s.tx)}</span>
                    </div>
                  </>
                ) : <p className={`text-[11px] ${s.state === "error" ? "text-rose-400" : "text-slate-500"}`}>{s.state === "connecting" ? "Bağlanılıyor..." : s.msg}</p>}
              </div>
            );
          })}
        </div>
      )}

      <div className={view === "cards" ? "grid gap-3" : "hidden"} style={{ gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))" }}>
        {selected.map((h) => {
          const s = data[h.id] ?? empty();
          const ramPct = s.ramTotal ? (s.ramUsed / s.ramTotal) * 100 : 0;
          const dot = s.state === "online" ? "bg-emerald-500" : s.state === "connecting" ? "bg-amberwarm-400 status-pulse" : s.state === "error" ? "bg-rose-500" : "bg-slate-600";
          return (
            <div key={h.id} className="rounded-lg border border-obsidian-700 bg-obsidian-850 p-3.5 space-y-3">
              <div className="flex items-start gap-2">
                <span className={`w-2 h-2 rounded-full mt-1.5 ${dot}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-100 truncate">{h.name}</div>
                  <div className="text-[10px] font-mono text-slate-500 truncate">{h.user}@{h.host}{s.os ? ` · ${s.os}` : ""}</div>
                </div>
                {s.state === "online" && <span className="text-[10px] font-mono text-slate-500">{s.ping} ms</span>}
              </div>

              {s.state !== "online" && (
                <p className={`text-xs ${s.state === "error" ? "text-rose-400" : "text-slate-500"}`}>
                  {s.state === "connecting" ? "Bağlanılıyor..." : s.state === "nocred" ? s.msg : `Hata: ${s.msg} (5 sn sonra yeniden denenir)`}
                </p>
              )}

              {s.state === "online" && (
                <>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs"><span className="text-slate-400">CPU{s.cores ? ` · ${s.cores} çekirdek` : ""}</span><span className={`font-mono ${s.cpu === null ? "text-slate-500" : levelText(s.cpu)}`}>{s.cpu === null ? "–" : `%${s.cpu.toFixed(0)}`}</span></div>
                    <div className="flex items-center gap-2"><div className="flex-1"><Bar pct={s.cpu ?? 0} /></div><Spark data={s.cpuH} max={100} color="#f59e0b" /></div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs"><span className="text-slate-400">RAM</span><span className={`font-mono ${levelText(ramPct)}`}>{fmtMb(s.ramUsed)} / {fmtMb(s.ramTotal)} · %{ramPct.toFixed(0)}</span></div>
                    <div className="flex items-center gap-2"><div className="flex-1"><Bar pct={ramPct} /></div><Spark data={s.ramH} max={100} color="#38bdf8" /></div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs"><span className="text-slate-400">Disk (/)</span><span className={`font-mono ${levelText(s.diskPct)}`}>{fmtMb(Math.round(s.diskUsed))} / {fmtMb(Math.round(s.diskTotal))} · %{s.diskPct}</span></div>
                    <Bar pct={s.diskPct} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-0.5"><span className="text-slate-400">Download</span><span className="font-mono text-slate-200">{s.rx === null ? "–" : `${fmtBytes(s.rx)}/sn`}</span></div>
                      <Spark data={s.rxH} color="#34d399" />
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-xs mb-0.5"><span className="text-slate-400">Upload</span><span className="font-mono text-slate-200">{s.tx === null ? "–" : `${fmtBytes(s.tx)}/sn`}</span></div>
                      <Spark data={s.txH} color="#a78bfa" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-obsidian-700">
                    <span>Yük: <span className="font-mono text-slate-300">{s.load || "–"}</span></span>
                    <span>Uptime: <span className="text-slate-300">{s.uptime || "–"}</span></span>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
