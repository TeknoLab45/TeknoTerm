import { useRef, useState, type ReactNode } from "react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { ChevronDown, Copy, Server } from "../lib/icons";
import type { Host, Stats } from "../types";
import { Popover } from "./form";
import { useT } from "../lib/i18n";

export interface ServerExtra { wan: string; ts: string; lan: string; hostname: string; kernel: string; arch: string }

/** Rozet: "kullanıcı@adres:port". Tıklayınca sunucu bilgi kartı açılır. */
export default function ServerInfo({ host, stats, extra, online, notify }: {
  host: Host; stats: Stats | null; extra: ServerExtra | null; online: boolean; notify: (m: string) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const copy = (v: string, what: string) => writeText(v).then(() => notify(t("info.copied", { what }))).catch(() => {});

  const Row = ({ label, value, mono = true, copyable = true }: { label: string; value?: ReactNode; mono?: boolean; copyable?: boolean }) =>
    !value ? null : (
      <div className="group flex items-center gap-2 px-3 py-1.5 hover:bg-obsidian-800/70">
        <span className="w-28 shrink-0 text-slate-500">{label}</span>
        <span className={`flex-1 min-w-0 truncate text-slate-100 ${mono ? "font-mono" : ""}`} title={typeof value === "string" ? value : undefined}>{value}</span>
        {copyable && typeof value === "string" && (
          <button onClick={() => copy(value, label)} title={t("term.copy")} className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-accent"><Copy size={12} /></button>
        )}
      </div>
    );
  const Section = ({ title }: { title: string }) => <div className="px-3 pt-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{title}</div>;

  return (
    <>
      <button ref={btn} onClick={() => setOpen((v) => !v)} title={t("info.tip")}
        className={`px-2.5 py-1 rounded-full border font-mono text-slate-200 truncate shrink-0 max-w-full flex items-center gap-1.5 ${open ? "bg-obsidian-700 border-obsidian-600" : "bg-obsidian-800 hover:bg-obsidian-700 border-obsidian-700"}`}>
        <span className="truncate">{host.user}@{host.host}<span className="text-slate-500">:{host.port}</span></span>
        <ChevronDown size={12} className={`text-slate-500 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <Popover anchor={btn} open={open} onClose={() => setOpen(false)} width={360}>
        <div className="text-xs pb-2">
          <div className="flex items-center gap-2 px-3 py-2.5 border-b border-obsidian-700">
            <span className="w-7 h-7 rounded-lg bg-obsidian-800 border border-obsidian-700 flex items-center justify-center text-accent shrink-0"><Server size={15} /></span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-100 truncate">{host.name}</div>
              <div className="text-[11px] text-slate-500 truncate">{extra?.hostname || host.group}</div>
            </div>
            <span className={`inline-flex items-center gap-1 text-[11px] ${online ? "text-success" : "text-slate-500"}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${online ? "bg-emerald-500" : "bg-slate-500"}`} />{online ? t("info.online") : t("info.offline")}
            </span>
          </div>
          <Section title={t("info.connection")} />
          <Row label={t("info.address")} value={host.host} />
          <Row label="Port" value={String(host.port)} />
          <Row label={t("info.user")} value={host.user} />
          <Row label={t("info.auth")} value={host.auth === "key" ? t("info.authKey") : t("info.authPw")} mono={false} copyable={false} />
          <Row label={t("info.group")} value={host.group} mono={false} copyable={false} />
          <Section title={t("info.network")} />
          <Row label={t("info.wan")} value={extra?.wan} />
          <Row label="Tailscale IP" value={extra?.ts} />
          <Row label={t("info.lan")} value={extra?.lan} />
          {online && !extra && <div className="px-3 py-1 text-slate-500">{t("info.netLoading")}</div>}
          <Section title={t("info.system")} />
          <Row label={t("info.os")} value={stats?.os} mono={false} />
          <Row label={t("info.kernel")} value={extra?.kernel} />
          <Row label={t("info.arch")} value={extra?.arch} />
          <Row label="Uptime" value={stats?.uptime} mono={false} copyable={false} />
          <Row label={t("info.load")} value={stats?.load} copyable={false} />
          <Row label={t("info.latency")} value={stats ? `${stats.ping} ms` : undefined} copyable={false} />
          <div className="px-3 pt-2 mt-1 border-t border-obsidian-700 flex">
            <button onClick={() => copy(`${host.user}@${host.host}`, t("info.connection"))} className="btn-s flex items-center gap-1.5 !py-1"><Copy size={12} /> {t("info.copyUa")}</button>
          </div>
        </div>
      </Popover>
    </>
  );
}
