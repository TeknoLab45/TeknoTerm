import { useEffect, useState } from "react";
import TerminalView, { type SessionStatus } from "./TerminalView";
import SftpPanel from "./SftpPanel";
import { sshExec } from "../lib/api";
import type { Tab } from "../types";

interface Props {
  tab: Tab;
  active: boolean;
  sid: string | null;
  status: SessionStatus;
  reconnectKey: number;
  onSid: (sid: string) => void;
  onStatus: (s: SessionStatus, msg?: string) => void;
  onReconnect: () => void;
  notify: (m: string) => void;
}

interface Stats { load: string; ram: string; ramPct: number; disk: string; os: string; uptime: string; ping: number }

const STATS_CMD =
  `cat /proc/loadavg | cut -d' ' -f1; free -m | awk 'NR==2{print $3" "$2}'; df -h / | awk 'NR==2{print $3" "$2}'; . /etc/os-release 2>/dev/null; echo "$PRETTY_NAME"; uptime -p 2>/dev/null`;

export default function SessionView(p: Props) {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    if (!p.sid || !p.active || p.status !== "online") return;
    let stop = false;
    const tick = async () => {
      const t0 = performance.now();
      try {
        const out = (await sshExec(p.sid!, STATS_CMD)).trim().split("\n");
        const [used, total] = (out[1] ?? "0 1").split(" ").map(Number);
        const [dUsed, dTotal] = (out[2] ?? "- -").split(" ");
        if (!stop)
          setStats({
            load: out[0] ?? "-",
            ram: `${(used / 1024).toFixed(1)} / ${(total / 1024).toFixed(1)} GB`,
            ramPct: total ? Math.round((used / total) * 100) : 0,
            disk: `${dUsed} / ${dTotal}`,
            os: out[3] || "Linux",
            uptime: (out[4] ?? "").replace(/^up /, ""),
            ping: Math.round(performance.now() - t0),
          });
      } catch {
        /* telemetri başarısızsa sessiz geç */
      }
    };
    tick();
    const h = setInterval(tick, 15000);
    return () => {
      stop = true;
      clearInterval(h);
    };
  }, [p.sid, p.active, p.status]);

  const h = p.tab.host;
  const dot = { connecting: "bg-amberwarm-400", online: "bg-emerald-400", closed: "bg-slate-500", error: "bg-rose-500" }[p.status];

  return (
    <div className={`${p.active ? "flex" : "hidden"} flex-1 flex-col min-h-0`}>
      <div className="bg-obsidian-850/60 border-b border-obsidian-700/80 px-4 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
        <div className="flex items-center gap-2.5">
          <span className={`w-2 h-2 rounded-full ${dot}`} />
          <span className="font-semibold text-slate-100">{h.name}</span>
          <span className="font-mono text-slate-500">{h.user}@{h.host}:{h.port}</span>
          {stats && <span className="text-slate-500">{stats.os}</span>}
        </div>
        <div className="flex items-center gap-4 font-mono text-slate-400">
          {stats && (
            <>
              <span>Yük <b className="text-slate-200">{stats.load}</b></span>
              <span>RAM <b className="text-slate-200">{stats.ram}</b> <i className="not-italic text-slate-500">%{stats.ramPct}</i></span>
              <span>Disk <b className="text-slate-200">{stats.disk}</b></span>
              <span>Ping <b className="text-slate-200">{stats.ping}ms</b></span>
              <span>Uptime <b className="text-slate-200">{stats.uptime}</b></span>
            </>
          )}
          {(p.status === "closed" || p.status === "error") && (
            <button onClick={p.onReconnect} className="btn-s text-amberwarm-400">Yeniden bağlan</button>
          )}
        </div>
      </div>
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <section className="flex-1 flex flex-col bg-[#0a0c0f] lg:border-r border-obsidian-700/80 min-w-0 min-h-[220px]">
          <TerminalView
            tab={p.tab}
            active={p.active}
            reconnectKey={p.reconnectKey}
            onSid={p.onSid}
            onStatus={p.onStatus}
          />
        </section>
        <SftpPanel sid={p.status === "online" ? p.sid : null} active={p.active} notify={p.notify} />
      </div>
    </div>
  );
}
