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
      <Row label="TeknoTerm" help={t("about.tagline")}><span className="font-mono text-xs text-slate-200">{ver && `v${ver}`}</span></Row>
      <Row label={t("about.license")}><span className="text-xs text-slate-300">MIT · TeknoLAB</span></Row>
      <Row label={t("about.dataDir")} help={t("about.dataDirHelp")}>
        <button onClick={() => openDataDir().catch((e) => notify(String(e)))} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5"><FolderOpen size={12} /> {t("sftp.open")}</button>
      </Row>
      <section className="pt-6" aria-labelledby="about-keys">
        <h3 id="about-keys" className="text-xs font-semibold text-slate-200 mb-2">{t("about.shortcuts")}</h3>
        <ul className="rounded-lg border border-obsidian-700 divide-y divide-obsidian-700/60 bg-obsidian-850/40">
          {KEYS.map(([k, d]) => (
            <li key={k} className="flex items-center justify-between gap-4 px-3 py-2.5 text-xs">
              <span className="text-slate-300 min-w-0">{t(d)}</span>
              <span className="shrink-0 flex items-center gap-1">
                {k.split("+").map((part, i) => (
                  <span key={i} className="flex items-center gap-1">
                    {i > 0 && <span aria-hidden className="text-slate-500">+</span>}
                    <kbd className="font-mono text-[11px] leading-none px-1.5 py-1 min-w-[1.75rem] text-center rounded-md bg-obsidian-900 border border-obsidian-600 border-b-2 text-slate-200">{part}</kbd>
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </SectionShell>
  );
}
