import { useEffect, useRef, useState } from "react";
import { Segmented } from "./form";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { Columns2, Globe, FolderOpen, RefreshCw, SquareTerminal, Zap } from "../lib/icons";
import TerminalView from "./TerminalView";
import SftpPanel from "./SftpPanel";
import { sshExec } from "../lib/api";
import { type SessionStatus } from "../lib/status";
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
  `cat /proc/loadavg | cut -d' ' -f1; free -m | awk 'NR==2{print $3" "$2}'; df -h / | awk 'NR==2{print $3" "$2" "$5}'; . /etc/os-release 2>/dev/null; echo "$PRETTY_NAME"; uptime -p 2>/dev/null; head -1 /proc/stat`;

/** Kaynak hücresi: üstte ad + metin, altta ilerleme çubuğu ve yüzde. Sol/sağ kenarlıkla ayrılır. */
function Metric({ label, text, pct }: { label: string; text: string; pct: number | null }) {
  const v = Math.min(100, Math.max(0, pct ?? 0));
  const color = v >= 85 ? "bg-rose-500" : v >= 65 ? "bg-amberwarm-500" : "bg-emerald-500";
  return (
    <div className="w-[116px] shrink-0 px-2.5 border-x border-obsidian-700/80 -mx-px flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-slate-500">{label}</span>
        <span className="text-slate-200 truncate">{text}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <div className="flex-1 h-1.5 rounded-full bg-obsidian-700 overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${v}%` }} />
        </div>
        <span className="w-8 text-right text-slate-400">{pct === null ? "–" : `%${Math.round(v)}`}</span>
      </div>
    </div>
  );
}

export default function SessionView(p: Props) {
  const [refreshing, setRefreshing] = useState(false);
  const [manual, setManual] = useState(0);
  // Hızlı çubuk: yanlışlıkla tıklamaya karşı ilk tık "hazırlar", 3 sn içinde ikinci tık çalıştırır.
  const [armed, setArmed] = useState<string | null>(null);
  const armTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(armTimer.current), []);
  const quickClick = (sn: Snippet) => {
    window.clearTimeout(armTimer.current);
    if (armed === sn.id) {
      setArmed(null);
      p.onRunSnippet(sn.command);
      return;
    }
    setArmed(sn.id);
    armTimer.current = window.setTimeout(() => setArmed(null), 3000);
  };
  // Başlık çok daralınca iki sütun yerine tek sütun / iki satır: üstte rozetler (kaymaz, tek satır), altta kaynaklar.
  const headRef = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = headRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { if (el.clientWidth > 0) setNarrow(el.clientWidth < 760); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [ips, setIps] = useState<{ wan: string; ts: string } | null>(null);
  const cpuPrev = useRef<{ total: number; idle: number } | null>(null);
  const onStatsRef = useRef(p.onStats);
  onStatsRef.current = p.onStats;

  // Genel (WAN) IP ve Tailscale IP: bağlantı başına bir kez, sunucunun kendi gözünden sorulur.
  useEffect(() => {
    setIps(null);
    if (!p.sid || p.status !== "online") return;
    let stop = false;
    const cmd = `(curl -fsS --max-time 4 https://api.ipify.org 2>/dev/null || wget -qO- -T4 https://api.ipify.org 2>/dev/null); echo; tailscale ip -4 2>/dev/null | head -1`;
    sshExec(p.sid, cmd).then((o) => {
      if (stop) return;
      const [wan = "", ts = ""] = o.trim().split("\n").map((x) => x.trim());
      const ok = (v: string) => /^[0-9a-fA-F:.]{3,45}$/.test(v) ? v : "";
      setIps({ wan: ok(wan), ts: ok(ts) });
    }).catch(() => {});
    return () => { stop = true; };
  }, [p.sid, p.status]);

  useEffect(() => {
    if (!p.sid || !p.active || p.status !== "online") return;
    let stop = false;
    const tick = async () => {
      const t0 = performance.now();
      setRefreshing(true);
      try {
        const out = (await sshExec(p.sid!, STATS_CMD)).trim().split("\n");
        const [used, total] = (out[1] ?? "0 1").split(" ").map(Number);
        const [dUsed, dTotal, dPct] = (out[2] ?? "- - 0%").split(" ");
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
            diskPct: parseInt(dPct) || 0,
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
  return (
    <div className={`${p.active ? "flex" : "hidden"} flex-1 flex-col min-h-0`}>
      <div ref={headRef} className={`bg-obsidian-850/60 border-b border-obsidian-700/80 px-4 py-2 flex ${narrow ? "flex-col items-stretch gap-2" : "flex-nowrap items-center justify-between gap-x-5"} shrink-0 text-xs`}>
        <div className={narrow ? "flex flex-nowrap items-center gap-2.5 overflow-x-auto pb-0.5" : "flex flex-wrap items-center gap-x-2.5 gap-y-1.5 flex-1 min-w-[180px]"}>
          <button
            onClick={() => writeText(h.host).then(() => p.notify("IP adresi kopyalandı")).catch(() => {})}
            title={`IP adresini kopyala (${h.host})`}
            className="px-2.5 py-1 rounded-full bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-700 font-mono text-slate-200 truncate shrink-0 max-w-full"
          >
            {h.user}@{h.host}<span className="text-slate-500">:{h.port}</span>
          </button>
          {s && <span className="px-2 py-0.5 rounded bg-obsidian-800 border border-obsidian-700 text-slate-400 truncate shrink-0 max-w-full whitespace-nowrap">{s.os}</span>}
          {ips?.wan && (
            <button onClick={() => writeText(ips.wan).then(() => p.notify("WAN IP kopyalandı")).catch(() => {})} title="Genel (WAN) IP adresi. Kopyalamak için tıkla"
              className="px-2 py-0.5 rounded bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-700 text-slate-400 font-mono whitespace-nowrap shrink-0 max-w-full flex items-center gap-1.5"><Globe size={12} className="text-info shrink-0" />{ips.wan}</button>
          )}
          {ips?.ts && (
            <button onClick={() => writeText(ips.ts).then(() => p.notify("Tailscale IP kopyalandı")).catch(() => {})} title="Tailscale IP adresi; kopyalamak için tıkla"
              className="px-2 py-0.5 rounded bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-700 text-slate-400 font-mono whitespace-nowrap shrink-0 max-w-full">TS {ips.ts}</button>
          )}
          {s?.uptime && <span className="text-slate-500 whitespace-nowrap shrink-0">↑ {s.uptime}</span>}
        </div>
        <div className={`flex flex-nowrap items-center gap-3 font-mono text-[11px] whitespace-nowrap ${narrow ? "overflow-x-auto justify-between" : "shrink-0"}`}>
          {/* Sağ sütun: kaynaklar + görünüm düğmeleri; pencere daralınca alt satıra inmez */}
          {s && p.status === "online" && (
            <>
              <Metric label="CPU" text={s.cpu === null ? "–" : `%${s.cpu}`} pct={s.cpu} />
              <Metric label="RAM" text={s.ram} pct={s.ramPct} />
              <Metric label="Disk" text={s.disk} pct={s.diskPct} />
              <span className={`text-slate-500 pl-3 ${narrow ? "" : "hidden min-[1200px]:inline"}`}>Ping <b className="text-slate-200 font-medium">{s.ping}ms</b></span>
            </>
          )}
          <button onClick={() => setManual((m) => m + 1)} disabled={p.status !== "online"} title="Yenile" className="ico disabled:opacity-30">
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
          </button>
          <Segmented size="sm" value={p.layout} onChange={p.onLayout} options={[
            { value: "split", icon: <Columns2 size={13} />, title: "Terminal + Dosyalar" },
            { value: "terminal", icon: <SquareTerminal size={13} />, title: "Yalnız terminal" },
            { value: "files", icon: <FolderOpen size={13} />, title: "Yalnız dosyalar" },
          ]} />
        </div>
      </div>
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <section className={`${showTerm ? "flex" : "hidden"} flex-1 flex-col bg-term-bg lg:border-r border-obsidian-700/80 min-w-0 min-h-[220px]`}>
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
          {p.snippets.some((sn) => sn.quick !== false) && (
            <div className="px-3 py-1.5 bg-obsidian-850/90 border-t border-obsidian-700/60 flex items-center gap-1.5 overflow-x-auto shrink-0">
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mr-1 shrink-0 flex items-center gap-1"><Zap size={11} /> Hızlı:</span>
              {p.snippets.filter((sn) => sn.quick !== false).slice(0, 8).map((sn) => (
                <div key={sn.id} className="relative shrink-0">
                  <button disabled={p.status !== "online"} title={armed === sn.id ? "Çalıştırmak için tekrar tıkla" : `${sn.command}

Çalıştırmak için iki kez tıkla`} onClick={() => quickClick(sn)}
                    className={`px-2 py-0.5 rounded border font-mono text-[11px] disabled:opacity-40 ${armed === sn.id ? "bg-amberwarm-500/10 border-amberwarm-500/70 text-accent" : "bg-obsidian-800 hover:bg-obsidian-700 border-obsidian-700 text-slate-300 hover:text-accent"}`}>
                    {sn.name}
                  </button>
                  {armed === sn.id && (
                    <div className="absolute left-0 right-0 -bottom-[5px] h-[3px] rounded-full bg-obsidian-700 overflow-hidden">
                      <div key={armed} className="quick-countdown h-full rounded-full bg-amberwarm-500" />
                    </div>
                  )}
                </div>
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
