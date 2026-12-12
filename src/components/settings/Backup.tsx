import { useState } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import { Download, Upload } from "../../lib/icons";
import type { Store } from "../../types";
import {
  backupCheckPassphrase, backupExport, backupImportSecrets, backupRead, knownHostsImport, type BackupInfo,
} from "../../lib/api";
import {
  backupFileName, buildPayload, mergeHosts, mergeSnippets, parseIncoming, type ExportChoice, type ImportMode,
} from "../../lib/backup";
import { replaceSettings } from "../../lib/settings";
import { setMode } from "../../lib/theme";
import { Modal, useDialogs } from "../Dialogs";
import { Checkbox, Field, PasswordInput, Segmented } from "../form";
import { Row, SectionShell } from "./ui";
import { locale, t as tr, useT } from "../../lib/i18n";

const FILTERS = () => [{ name: tr("bk.fileKind"), extensions: ["json"] }];

export default function Backup({ store, onStore, notify }: { store: Store; onStore: (s: Store) => void; notify: (m: string) => void }) {
  const t = useT();
  const [exp, setExp] = useState(false);
  const [imp, setImp] = useState<{ path: string; info: BackupInfo } | null>(null);

  const pickImport = async () => {
    try {
      const path = await open({ multiple: false, directory: false, title: t("bk.openDialog"), filters: FILTERS() });
      if (typeof path !== "string") return;
      setImp({ path, info: await backupRead(path) });
    } catch (e) { notify(String(e)); }
  };

  return (
    <SectionShell title={t("set.backup")}>
      <p className="text-[11px] text-slate-500 mb-2 leading-snug">{t("bk.intro")}</p>
      <Row label={t("bk.export")} help={t("bk.exportHelp")}>
        <button onClick={() => setExp(true)} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5"><Upload size={13} /> {t("bk.export")}</button>
      </Row>
      <Row label={t("bk.import")} help={t("bk.importHelp")}>
        <button onClick={pickImport} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5"><Download size={13} /> {t("bk.import")}</button>
      </Row>
      {exp && <ExportDialog store={store} notify={notify} onClose={() => setExp(false)} />}
      {imp && <ImportDialog store={store} onStore={onStore} notify={notify} path={imp.path} info={imp.info} onClose={() => setImp(null)} />}
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ Dışa aktar */
function ExportDialog({ store, notify, onClose }: { store: Store; notify: (m: string) => void; onClose: () => void }) {
  const t = useT();
  const [c, setC] = useState<ExportChoice>({ snippets: true, hosts: true, knownHosts: false, secrets: false, keyFiles: false });
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<ExportChoice>) => setC((x) => {
    const n = { ...x, ...p };
    if (!n.hosts) { n.secrets = false; n.keyFiles = false; }
    if (!n.secrets) n.keyFiles = false;
    return n;
  });
  const needPw = c.hosts && c.secrets;
  const pwErr = !needPw ? null : pw.length < 8 ? t("bk.passShort") : pw !== pw2 ? t("bk.passMismatch") : null;

  const go = async () => {
    if (pwErr) return;
    const path = await save({ title: t("bk.saveDialog"), defaultPath: backupFileName(), filters: FILTERS() });
    if (!path) return;
    setBusy(true);
    try {
      const payload = await buildPayload(store, c);
      const r = await backupExport(path, payload, needPw ? store.hosts.map((h) => h.id) : [], needPw && c.keyFiles, c.knownHosts, needPw ? pw : null);
      notify(r.sealed ? t("bk.exportedSecrets", { n: r.sealed }) : t("bk.exported"));
      if (r.missingKeyFiles) notify(t("bk.missingKeys", { n: r.missingKeyFiles }));
      onClose();
    } catch (e) { notify(String(e)); setBusy(false); }
  };

  return (
    <Modal title={t("bk.exportTitle")} size="form" onClose={onClose}>
      <div className="p-4 space-y-3 text-xs">
        <div className="space-y-2.5">
          <Checkbox checked disabled onChange={() => {}}>{t("bk.secSettings")} <span className="text-slate-500">— {t("bk.secSettingsHelp")}</span></Checkbox><br />
          <Checkbox checked={c.snippets} onChange={(v) => set({ snippets: v })}>{t("bk.secSnippets")} <span className="text-slate-500">({store.snippets.length})</span></Checkbox><br />
          <Checkbox checked={c.hosts} onChange={(v) => set({ hosts: v })}>{t("bk.secHosts")} <span className="text-slate-500">({store.hosts.length})</span></Checkbox><br />
          <Checkbox checked={c.knownHosts} onChange={(v) => set({ knownHosts: v })}>{t("bk.secKnown")}</Checkbox>
        </div>
        <div className={`rounded-lg border border-obsidian-700 p-3 space-y-2.5 ${c.hosts ? "" : "opacity-50"}`}>
          <Checkbox checked={c.secrets} disabled={!c.hosts} onChange={(v) => set({ secrets: v })}>{t("bk.secSecrets")}</Checkbox>
          <p className="text-[11px] text-slate-500 leading-snug">{t("bk.secSecretsHelp")}</p>
          <div className="pl-5">
            <Checkbox checked={c.keyFiles} disabled={!c.secrets} onChange={(v) => set({ keyFiles: v })}>{t("bk.secKeyFiles")}</Checkbox>
            <p className="text-[11px] text-slate-500 leading-snug mt-1">{t("bk.secKeyFilesHelp")}</p>
          </div>
          {needPw && (
            <div className="space-y-2 pt-1">
              <Field label={t("bk.pass")}>{(id) => <PasswordInput id={id} value={pw} onChange={setPw} autoFocus />}</Field>
              <Field label={t("bk.pass2")} error={pw2 && pwErr}>{(id) => <PasswordInput id={id} value={pw2} onChange={setPw2} invalid={!!pw2 && !!pwErr} />}</Field>
              <p className="text-[11px] text-warn leading-snug">{t("bk.passWarn")}</p>
            </div>
          )}
          {c.hosts && !c.secrets && <p className="text-[11px] text-slate-500">{t("bk.noSecrets")}</p>}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg bg-obsidian-800 text-slate-300">{t("common.cancel")}</button>
          <button type="button" onClick={go} disabled={busy || !!pwErr} className="px-4 py-2 rounded-lg bg-amberwarm-500 text-[#090A0D] font-semibold disabled:opacity-50">{t("bk.doExport")}</button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ İçe aktar */
function ImportDialog({ store, onStore, notify, path, info, onClose }: {
  store: Store; onStore: (s: Store) => void; notify: (m: string) => void; path: string; info: BackupInfo; onClose: () => void;
}) {
  const t = useT();
  const { confirm } = useDialogs();
  const inc = parseIncoming(info.payload);
  const [pick, setPick] = useState({
    settings: !!inc.settings, snippets: !!inc.snippets, hosts: !!inc.hosts, knownHosts: !!inc.knownHosts,
  });
  const [mode, setMode_] = useState<ImportMode>("merge");
  const [restore, setRestore] = useState(info.hasSecrets);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const hasAny = !!(inc.settings || inc.snippets || inc.hosts || inc.knownHosts);
  const anySel = Object.values(pick).some(Boolean);
  const canSecrets = info.hasSecrets && pick.hosts;
  const created = typeof info.payload.createdAt === "string" ? new Date(info.payload.createdAt).toLocaleString(locale()) : "";
  const skipped = (pick.hosts ? inc.skippedHosts : 0) + (pick.snippets ? inc.skippedSnippets : 0);

  const go = async () => {
    setErr(null);
    if (mode === "replace" && (pick.hosts || pick.snippets)) {
      const ok = await confirm({ title: t("bk.replaceTitle"), message: t("bk.replaceMsg"), danger: true, confirmLabel: t("bk.replaceGo") });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const withSecrets = canSecrets && restore && pw !== "";
      // Önce parola doğrulanır; yanlışsa hiçbir şey yazılmaz.
      if (withSecrets) {
        try { await backupCheckPassphrase(path, pw); } catch (e) { setErr(String(e)); setBusy(false); return; }
      }
      let next: Store = { ...store };
      const done: string[] = [];
      let idMap: Record<string, string> = {};
      if (pick.snippets && inc.snippets) {
        const r = mergeSnippets(store.snippets, inc.snippets, mode);
        next = { ...next, snippets: r.list };
        done.push(t("bk.dSnippets", { a: r.added, u: r.updated }));
      }
      if (pick.hosts && inc.hosts) {
        const r = mergeHosts(store.hosts, inc.hosts, mode);
        idMap = r.idMap;
        next = { ...next, hosts: r.list };
        done.push(t("bk.dHosts", { a: r.added, u: r.updated }));
      }
      if (withSecrets) {
        const s = await backupImportSecrets(path, pw, idMap);
        next = { ...next, hosts: next.hosts.map((h) => (s.keyPaths[h.id] ? { ...h, keyPath: s.keyPaths[h.id] } : h)) };
        done.push(t("bk.dSecrets", { n: s.restored }));
      }
      if (pick.knownHosts && inc.knownHosts) {
        const n = await knownHostsImport(inc.knownHosts, mode === "replace");
        done.push(t("bk.dKnown", { n }));
      }
      if (next.hosts !== store.hosts || next.snippets !== store.snippets) onStore(next);
      if (pick.settings && inc.settings) {
        if (inc.theme) setMode(inc.theme);
        replaceSettings(inc.settings);
        done.unshift(t("bk.dSettings"));
      }
      notify(t("bk.done", { s: done.join(", ") }));
      onClose();
    } catch (e) { setErr(String(e)); setBusy(false); }
  };

  const Item = ({ k, label, n }: { k: keyof typeof pick; label: string; n?: string }) => (
    <Checkbox checked={pick[k]} disabled={!(k === "settings" ? inc.settings : inc[k])} onChange={(v) => setPick((p) => ({ ...p, [k]: v }))}>
      {label} {n && <span className="text-slate-500">({n})</span>}
    </Checkbox>
  );

  return (
    <Modal title={t("bk.importTitle")} size="form" onClose={onClose}>
      <div className="p-4 space-y-3 text-xs">
        <div className="text-[11px] text-slate-500 leading-snug">
          <div className="font-mono text-slate-400 truncate" title={path}>{path.split(/[\\/]/).pop()}</div>
          {[created && t("bk.created", { d: created }), typeof info.payload.app === "string" && info.payload.app && t("bk.fromVer", { v: info.payload.app })].filter(Boolean).join(" · ")}
        </div>
        {!hasAny ? <p className="text-warn">{t("bk.nothing")}</p> : (
          <div className="space-y-2.5">
            <Item k="settings" label={t("bk.secSettings")} />
            {inc.snippets && <><br /><Item k="snippets" label={t("bk.secSnippets")} n={String(inc.snippets.length)} /></>}
            {inc.hosts && <><br /><Item k="hosts" label={t("bk.secHosts")} n={t("bk.inFile", { n: inc.hosts.length })} /></>}
            {inc.knownHosts && <><br /><Item k="knownHosts" label={t("bk.secKnown")} n={String(Object.keys(inc.knownHosts).length)} /></>}
          </div>
        )}
        {skipped > 0 && <p className="text-[11px] text-warn">{t("bk.skipped", { n: skipped })}</p>}
        {(pick.hosts || pick.snippets) && (
          <div>
            <div className="text-slate-400 mb-1">{t("bk.mode")}</div>
            <Segmented value={mode} onChange={setMode_} options={[{ value: "merge", label: t("bk.merge") }, { value: "replace", label: t("bk.replace") }]} />
            <p className={`mt-1 text-[11px] ${mode === "replace" ? "text-danger" : "text-slate-500"}`}>{mode === "merge" ? t("bk.mergeHelp") : t("bk.replaceHelp")}</p>
          </div>
        )}
        {info.hasSecrets && (
          <div className={`rounded-lg border border-obsidian-700 p-3 space-y-2 ${pick.hosts ? "" : "opacity-50"}`}>
            <div className="text-slate-300">{t("bk.secretsInFile", { n: info.secretCount, k: info.keyFileCount })}</div>
            <Checkbox checked={restore && canSecrets} disabled={!canSecrets} onChange={setRestore}>{t("bk.restoreSecrets")}</Checkbox>
            {canSecrets && restore && (
              <Field label={t("bk.importPass")} error={err}>
                {(id) => <PasswordInput id={id} value={pw} onChange={(v) => { setPw(v); setErr(null); }} invalid={!!err} />}
              </Field>
            )}
            {canSecrets && restore && pw === "" && <p className="text-[11px] text-slate-500">{t("bk.noPassWarn")}</p>}
          </div>
        )}
        {err && !(canSecrets && restore) && <p className="text-[11px] text-danger">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg bg-obsidian-800 text-slate-300">{t("common.cancel")}</button>
          <button type="button" onClick={go} disabled={busy || !anySel} className="px-4 py-2 rounded-lg bg-amberwarm-500 text-[#090A0D] font-semibold disabled:opacity-50">{t("bk.doImport")}</button>
        </div>
      </div>
    </Modal>
  );
}
