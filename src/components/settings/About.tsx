import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { FolderOpen } from "../../lib/icons";
import { openDataDir } from "../../lib/api";
import { Row, SectionShell } from "./ui";
import { useT, type TKey } from "../../lib/i18n";

const KEYS: Array<[string, TKey]> = [
  ["Ctrl+K", "about.kPalette"], ["Ctrl+,", "page.settings"], ["Ctrl+B", "about.kFiles"],
  ["Ctrl+C", "about.kCopy"], ["Ctrl+V", "about.kPaste"], ["Esc", "about.kEsc"],
];

export default function About({ notify }: { notify: (m: string) => void }) {
  const t = useT();
  const [ver, setVer] = useState("");
  useEffect(() => { getVersion().then(setVer).catch(() => {}); }, []);
  return (
    <SectionShell title={t("about.title")}>
      <Row label="TeknoTerm" help={t("about.tagline")}><span className="font-mono text-xs text-slate-300">{ver && `v${ver}`}</span></Row>
      <Row label={t("about.license")}><span className="text-xs text-slate-300">MIT · TeknoLAB</span></Row>
      <Row label={t("about.dataDir")} help={t("about.dataDirHelp")}>
        <button onClick={() => openDataDir().catch((e) => notify(String(e)))} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5"><FolderOpen size={12} /> {t("sftp.open")}</button>
      </Row>
      <div className="pt-4">
        <div className="text-xs text-slate-200 mb-2">{t("about.shortcuts")}</div>
        <div className="rounded-lg border border-obsidian-700 divide-y divide-obsidian-700/60">
          {KEYS.map(([k, d]) => (
            <div key={k} className="flex items-center gap-3 px-3 py-2 text-xs">
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-obsidian-900 border border-obsidian-700 w-16 text-center">{k}</kbd>
              <span className="text-slate-400">{t(d)}</span>
            </div>
          ))}
        </div>
      </div>
    </SectionShell>
  );
}
