import { useEffect, useRef, useState } from "react";
import { Columns2, FolderOpen, RefreshCw, SquareTerminal, Zap } from "lucide-react";
import TerminalView from "./TerminalView";
import SftpPanel from "./SftpPanel";
import { sshExec } from "../lib/api";
import { statusColor, type SessionStatus } from "../lib/status";
import type { Layout, Snippet, Stats, Tab } from "../types";

interface Props {
  tab: Tab;
  active: boolean;
  layout: Layout;
  onLayout: (l: Layout) => void;
  sid: string | null;
  status: SessionStatus;
  errorMsg: string | null;
  reconnectKey: number;
  refreshKey: number;
  snippets: Snippet[];
  stats: Stats | null;
  onStats: (s: Stats) => void;
  onRunSnippet: (command: string) => void;
  onSid: (sid: string) => void;
  onStatus: (s: SessionStatus, msg?: string) => void;
  onReconnect: () => void;
  notify: (m: string) => void;
}

const STATS_CMD =
  `cat /proc/loadavg | cut -d' ' -f1; free -m | awk 'NR==2{print $3" "$2}'; df -h / | awk 'NR==2{print $3" "$2}'; . /etc/os-release 2>/dev/null; echo "$PRETTY_NAME"; uptime -p 2>/dev/null; head -1 /proc/stat`;

function Bar({ label, pct, text }: { label: string; pct: number | null; text: string }) {
  const v = pct ?? 0;
  return (
    <div className="flex items-center gap-2 min-w-[130px]">
      <span className="text-slate-500 w-7">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-obsidian-700 overflow-hidden">
        <div className={`h-full rounded-full transition-all ${v > 80 ? "bg-amberwarm-500" : "bg-emerald-400"}`} style={{ width: `${Math.min(100, v)}%` }} />
      </div>
      <span className="text-slate-200 w-[64px] text-right">{text}</span>
    </div>
  );
}

export default function SessionView(p: Props) {
  const [refreshing, setRefreshing] = useState(false);
  const [manual, setManual] = useState(0);
  const cpuPrev = useRef<{ total: number; idle: number } | null>(null);
  const onStatsRef = useRef(p.onStats);
  onStatsRef.current = p.onStats;

  useEffect(() => {
    if (!p.sid || !p.active || p.status !== "online") return;
    let stop = false;
    const tick = async () => {
      const t0 = performance.now();
      setRefreshing(true);
      try {
        const out = (await sshExec(p.sid!, STATS_CMD)).trim().split("\n");
        const [used, total] = (out[1] ?? "0 1").split(" ").map(Number);
        const [dUsed, dTotal] = (out[2] ?? "- -").split(" ");
        let cpu: number | null = null;
        const nums = (out[5] ?? "").split(/\s+/).slice(1).map(Number);
        if (nums.length >= 5) {
          const sum = nums.reduce((a, b) => a + (b || 0), 0);
          const idle = nums[3] + (nums[4] || 0);
          const prev = cpuPrev.current;
          if (prev && sum > prev.total) cpu = Math.round(100 * (1 - (idle - prev.idle) / (sum - prev.total)));
          cpuPrev.current = { total: sum, idle };
        }
        if (!stop)
          onStatsRef.current({
            cpu,
            load: out[0] ?? "-",
            ram: `${(used / 1024).toFixed(1)}/${(total / 1024).toFixed(1)}G`,
            ramPct: total ? Math.round((used / total) * 100) : 0,
            disk: `${dUsed} / ${dTotal}`,
            os: out[3] || "Linux",
            uptime: (out[4] ?? "").replace(/^up /, ""),
            ping: Math.round(performance.now() - t0),
          });
      } catch {
        /* telemetri başarısızsa sessiz geç */
      } finally {
        if (!stop) setRefreshing(false);
      }
    };
    tick();
    const h = setInterval(tick, 5000);
    return () => {
      stop = true;
      clearInterval(h);
    };
  }, [p.sid, p.active, p.status, p.refreshKey, manual]);

  const h = p.tab.host;
  const s = p.stats;
  const showTerm = p.layout !== "files";
  const showFiles = p.layout !== "terminal";
  const seg = (l: Layout, icon: JSX.Element, title: string) => (
    <button
      key={l}
      onClick={() => p.onLayout(l)}
      title={title}
      className={`px-2 py-1 flex items-center gap-1 ${p.layout === l ? "bg-amberwarm-500 text-obsidian-950" : "text-slate-400 hover:bg-obsidian-700"}`}
    >
      {icon}
    </button>
  );

  return (
    <div className={`${p.active ? "flex" : "hidden"} flex-1 flex-col min-h-0`}>
      <div className="bg-obsidian-850/60 border-b border-obsidian-700/80 px-4 py-2 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 shrink-0 text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-obsidian-800 border border-obsidian-700 font-mono text-slate-200">
            <span className={`w-1.5 h-1.5 rounded-full ${statusColor(p.status)}`} />
            {h.user}@{h.host}<span className="text-slate-500">:{h.port}</span>
          </span>
          {s && <span className="px-2 py-0.5 rounded bg-obsidian-800 border border-obsidian-700 text-slate-400 truncate">{s.os}</span>}
          {s?.uptime && <span className="text-slate-500 whitespace-nowrap">↑ {s.uptime}</span>}
        </div>
        <div className="flex items-center gap-4 font-mono text-[11px]">
          {s && p.status === "online" && (
            <>
              <Bar label="CPU" pct={s.cpu} text={s.cpu === null ? "–" : `%${s.cpu}`} />
              <Bar label="RAM" pct={s.ramPct} text={s.ram} />
              <span className="text-slate-500">Disk <b className="text-slate-200 font-medium">{s.disk}</b></span>
              <span className="text-slate-500">Ping <b className="text-slate-200 font-medium">{s.ping}ms</b></span>
            </>
          )}
          <button onClick={() => setManual((m) => m + 1)} disabled={p.status !== "online"} title="Yenile" className="ico disabled:opacity-30">
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
          </button>
          <div className="flex rounded-md overflow-hidden border border-obsidian-700">
            {seg("split", <Columns2 size={13} />, "Terminal + Dosyalar")}
            {seg("terminal", <SquareTerminal size={13} />, "Yalnız terminal")}
            {seg("files", <FolderOpen size={13} />, "Yalnız dosyalar")}
          </div>
        </div>
      </div>
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <section className={`${showTerm ? "flex" : "hidden"} flex-1 flex-col bg-[#0a0c0f] lg:border-r border-obsidian-700/80 min-w-0 min-h-[220px]`}>
          <TerminalView
            tab={p.tab}
            active={p.active}
            visible={showTerm}
            status={p.status}
            errorMsg={p.errorMsg}
            reconnectKey={p.reconnectKey}
            onSid={p.onSid}
            onStatus={p.onStatus}
            onReconnect={p.onReconnect}
          />
          {p.snippets.length > 0 && (
            <div className="px-3 py-1.5 bg-obsidian-850/90 border-t border-obsidian-700/60 flex items-center gap-1.5 overflow-x-auto shrink-0">
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mr-1 shrink-0 flex items-center gap-1"><Zap size={11} /> Hızlı:</span>
              {p.snippets.slice(0, 8).map((sn) => (
                <button key={sn.id} disabled={p.status !== "online"} title={sn.command} onClick={() => p.onRunSnippet(sn.command)}
                  className="px-2 py-0.5 rounded bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-700 font-mono text-[11px] text-slate-300 hover:text-amberwarm-400 shrink-0 disabled:opacity-40">
                  {sn.name}
                </button>
              ))}
            </div>
          )}
        </section>
        <div className={`${showFiles ? "flex" : "hidden"} ${showTerm ? "lg:w-[44%]" : "flex-1"} w-full min-w-0`}>
          <SftpPanel sid={p.status === "online" ? p.sid : null} active={p.active} visible={showFiles} notify={p.notify} />
        </div>
      </div>
    </div>
  );
}
