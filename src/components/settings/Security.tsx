import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "../../lib/icons";
import { knownHostsDelete, knownHostsList, secretDelete } from "../../lib/api";
import type { Host, KnownHostInfo } from "../../types";
import { useDialogs } from "../Dialogs";
import { Row, SectionShell } from "./ui";
import { tj, useT } from "../../lib/i18n";

export default function Security({ hosts, notify }: { hosts: Host[]; notify: (m: string) => void }) {
  const t = useT();
  const { confirm } = useDialogs();
  const [list, setList] = useState<KnownHostInfo[] | null>(null);
  const reload = useCallback(() => { knownHostsList().then(setList).catch((e) => { setList([]); notify(String(e)); }); }, [notify]);
  useEffect(reload, [reload]);

  const del = async (k: KnownHostInfo) => {
    const ok = await confirm({
      title: t("sec.delKeyTitle"),
      message: tj("sec.delKeyMsg", { key: <b className="font-mono text-slate-100">{k.key}</b> }),
      danger: true,
    });
    if (!ok) return;
    try { await knownHostsDelete(k.key); notify(t("sec.deleted")); } catch (e) { notify(String(e)); }
    reload();
  };

  const clearSecrets = async () => {
    const ok = await confirm({
      title: t("sec.clearTitle"),
      message: tj("sec.clearMsg", { all: <b className="text-slate-100">{t("sec.clearAll")}</b>, n: hosts.length }),
      danger: true, confirmLabel: t("term.clear"),
    });
    if (!ok) return;
    await Promise.all(hosts.map((h) => secretDelete(h.id).catch(() => {})));
    notify(t("sec.cleared"));
  };

  return (
    <SectionShell title={t("set.security")}>
      <Row label={t("sec.clearTitle")} help={t("sec.clearHelp")}>
        <button onClick={clearSecrets} disabled={hosts.length === 0} className="btn-s !px-3 !py-1.5 !text-danger disabled:opacity-50">{t("term.clear")}</button>
      </Row>
      <div className="pt-4">
        <div className="text-xs text-slate-200 mb-1">{t("sec.known")}</div>
        <p className="text-[11px] text-slate-500 mb-2 leading-snug">{t("sec.knownHelp")}</p>
        <div className="rounded-lg border border-obsidian-700 divide-y divide-obsidian-700/60">
          {list === null && <p className="p-3 text-xs text-slate-500">{t("sec.loading")}</p>}
          {list?.length === 0 && <p className="p-3 text-xs text-slate-500">{t("sec.none")}</p>}
          {list?.map((k) => (
            <div key={k.key} className="flex items-center gap-3 px-3 py-2">
              <span className="font-mono text-xs text-slate-200 w-56 truncate">{k.key}</span>
              <span className="font-mono text-[11px] text-slate-500 flex-1 truncate" title={k.fingerprint}>{k.fingerprint}</span>
              <button onClick={() => del(k)} title={t("sec.delEntry")} className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:bg-obsidian-800 hover:text-danger"><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
      </div>
    </SectionShell>
  );
}
