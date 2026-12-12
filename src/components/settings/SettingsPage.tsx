import { useState, type ReactNode } from "react";
import { Info, Eye, Globe, Server, Shield, SquareTerminal, Folder } from "../../lib/icons";
import type { Host } from "../../types";
import General from "./General";
import Appearance from "./Appearance";
import TerminalSection from "./TerminalSection";
import Connection from "./Connection";
import Files from "./Files";
import Security from "./Security";
import About from "./About";

type Sec = "general" | "appearance" | "terminal" | "connection" | "files" | "security" | "about";
const NAV: Array<{ id: Sec; label: string; icon: ReactNode }> = [
  { id: "general", label: "Genel", icon: <Globe size={14} /> },
  { id: "appearance", label: "Görünüm", icon: <Eye size={14} /> },
  { id: "terminal", label: "Terminal", icon: <SquareTerminal size={14} /> },
  { id: "connection", label: "Bağlantı", icon: <Server size={14} /> },
  { id: "files", label: "Dosyalar", icon: <Folder size={14} /> },
  { id: "security", label: "Güvenlik", icon: <Shield size={14} /> },
  { id: "about", label: "Hakkında", icon: <Info size={14} /> },
];

/** Ayarlar sekmesi: solda alt kenar çubuğu, sağda seçili bölüm. Değişiklikler anında uygulanır ve kaydedilir. */
export default function SettingsPage({ hosts, notify }: { hosts: Host[]; notify: (m: string) => void }) {
  const [sec, setSec] = useState<Sec>("general");
  return (
    <>
      <nav className="w-52 shrink-0 bg-obsidian-850 border-r border-obsidian-700/80 p-2.5 space-y-0.5 overflow-y-auto">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-2 py-1.5">Ayarlar</div>
        {NAV.map((n) => (
          <button key={n.id} onClick={() => setSec(n.id)}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-left border ${sec === n.id ? "bg-obsidian-800 border-amberwarm-500/60 text-accent font-semibold" : "border-transparent text-slate-300 hover:bg-obsidian-800"}`}>
            <span className={sec === n.id ? "text-accent" : "text-slate-500"}>{n.icon}</span>{n.label}
          </button>
        ))}
      </nav>
      <div className="flex-1 min-w-0 overflow-y-auto p-6">
        {sec === "general" && <General />}
        {sec === "appearance" && <Appearance />}
        {sec === "terminal" && <TerminalSection />}
        {sec === "connection" && <Connection groups={[...new Set(hosts.map((h) => h.group))]} />}
        {sec === "files" && <Files />}
        {sec === "security" && <Security hosts={hosts} notify={notify} />}
        {sec === "about" && <About notify={notify} />}
      </div>
    </>
  );
}
