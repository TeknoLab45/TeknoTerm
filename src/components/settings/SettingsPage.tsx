import { useState, type ReactNode } from "react";
import { Info, Eye, Globe, Server, Shield, SquareTerminal, Folder, Save, Download } from "../../lib/icons";
import type { Store } from "../../types";
import Backup from "./Backup";
import General from "./General";
import Appearance from "./Appearance";
import TerminalSection from "./TerminalSection";
import Connection from "./Connection";
import Files from "./Files";
import Security from "./Security";
import Update from "./Update";
import About from "./About";
import { useT, type TKey } from "../../lib/i18n";

type Sec = "general" | "appearance" | "terminal" | "connection" | "files" | "security" | "backup" | "update" | "about";
const NAV: Array<{ id: Sec; label: TKey; icon: ReactNode }> = [
  { id: "general", label: "set.general", icon: <Globe size={14} /> },
  { id: "appearance", label: "set.appearance", icon: <Eye size={14} /> },
  { id: "terminal", label: "set.terminal", icon: <SquareTerminal size={14} /> },
  { id: "connection", label: "info.connection", icon: <Server size={14} /> },
  { id: "files", label: "set.files", icon: <Folder size={14} /> },
  { id: "security", label: "set.security", icon: <Shield size={14} /> },
  { id: "backup", label: "set.backup", icon: <Save size={14} /> },
  { id: "update", label: "upd.title", icon: <Download size={14} /> },
  { id: "about", label: "about.title", icon: <Info size={14} /> },
];

/** Ayarlar sekmesi: solda alt kenar çubuğu, sağda seçili bölüm. Değişiklikler anında uygulanır ve kaydedilir. */
export default function SettingsPage({ store, onStore, notify }: { store: Store; onStore: (s: Store) => void; notify: (m: string) => void }) {
  const hosts = store.hosts;
  const t = useT();
  const [sec, setSec] = useState<Sec>("general");
  return (
    <>
      <nav className="w-52 shrink-0 bg-obsidian-850 amb-side border-r border-obsidian-700/80 p-2.5 space-y-0.5 overflow-y-auto">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-2 py-1.5">{t("page.settings")}</div>
        {NAV.map((n) => (
          <button key={n.id} onClick={() => setSec(n.id)}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-left border ${sec === n.id ? "bg-obsidian-800 border-amberwarm-500/60 text-accent font-semibold" : "border-transparent text-slate-300 hover:bg-obsidian-800"}`}>
            <span className={sec === n.id ? "text-accent" : "text-slate-500"}>{n.icon}</span>{t(n.label)}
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
        {sec === "backup" && <Backup store={store} onStore={onStore} notify={notify} />}
        {sec === "update" && <Update notify={notify} />}
        {sec === "about" && <About notify={notify} />}
      </div>
    </>
  );
}
