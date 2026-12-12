import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { FolderOpen } from "../../lib/icons";
import { openDataDir } from "../../lib/api";
import { Row, SectionShell } from "./ui";

const KEYS: Array<[string, string]> = [
  ["Ctrl+K", "Komut paleti"], ["Ctrl+,", "Ayarlar"], ["Ctrl+B", "Dosya panelini aç/kapat"],
  ["Ctrl+C", "Seçili metni kopyala (seçim yoksa ^C)"], ["Ctrl+V", "Panodan yapıştır"], ["Esc", "Açık pencereyi kapat"],
];

export default function About({ notify }: { notify: (m: string) => void }) {
  const [ver, setVer] = useState("");
  useEffect(() => { getVersion().then(setVer).catch(() => {}); }, []);
  return (
    <SectionShell title="Hakkında">
      <Row label="TeknoTerm" help="Windows için hafif SSH / SFTP istemcisi."><span className="font-mono text-xs text-slate-300">{ver && `v${ver}`}</span></Row>
      <Row label="Lisans"><span className="text-xs text-slate-300">MIT · TeknoLAB</span></Row>
      <Row label="Veri klasörü" help="Sunucu listesi, snippetler ve bilinen anahtarlar burada saklanır.">
        <button onClick={() => openDataDir().catch((e) => notify(String(e)))} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5"><FolderOpen size={12} /> Aç</button>
      </Row>
      <div className="pt-4">
        <div className="text-xs text-slate-200 mb-2">Kısayollar</div>
        <div className="rounded-lg border border-obsidian-700 divide-y divide-obsidian-700/60">
          {KEYS.map(([k, d]) => (
            <div key={k} className="flex items-center gap-3 px-3 py-2 text-xs">
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-obsidian-900 border border-obsidian-700 w-16 text-center">{k}</kbd>
              <span className="text-slate-400">{d}</span>
            </div>
          ))}
        </div>
      </div>
    </SectionShell>
  );
}
