import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { Download, RotateCw } from "../../lib/icons";
import { openUrl, updateCheck, updateInstall, type UpdateInfo } from "../../lib/api";
import { Row, SectionShell } from "./ui";
import { useT } from "../../lib/i18n";

/** "1.2.3" sürümlerini sayısal karşılaştırır: b, a'dan yeni ise true. */
function newer(a: string, b: string) {
  const p = (v: string) => v.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const [x, y] = [p(a), p(b)];
  for (let i = 0; i < 3; i++) if ((y[i] ?? 0) !== (x[i] ?? 0)) return (y[i] ?? 0) > (x[i] ?? 0);
  return false;
}

export default function Update({ notify }: { notify: (m: string) => void }) {
  const t = useT();
  const [ver, setVer] = useState("");
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [busy, setBusy] = useState<"" | "check" | "install">("");
  const [err, setErr] = useState("");
  useEffect(() => { getVersion().then(setVer).catch(() => {}); }, []);

  const check = async () => {
    setBusy("check"); setErr("");
    try { setInfo(await updateCheck()); } catch (e) { setInfo(null); setErr(String(e)); }
    setBusy("");
  };
  const install = async () => {
    if (!info?.assetUrl) return;
    setBusy("install"); setErr("");
    try { await updateInstall(info.assetUrl); } catch (e) { setErr(String(e)); notify(String(e)); setBusy(""); }
  };

  const hasNew = !!info && !!ver && newer(ver, info.version);
  return (
    <SectionShell title={t("upd.title")}>
      <Row label={t("upd.current")}><span className="font-mono text-xs text-slate-300">{ver && `v${ver}`}</span></Row>
      <Row label={t("upd.check")} help={t("upd.checkHelp")}>
        <button onClick={check} disabled={busy !== ""} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5 disabled:opacity-50">
          <RotateCw size={12} className={busy === "check" ? "animate-spin" : ""} /> {busy === "check" ? t("upd.checking") : t("upd.checkBtn")}
        </button>
      </Row>
      {err && <div className="mt-3 text-xs text-red-400 break-words">{t("upd.error")}: {err}</div>}
      {info && !err && !hasNew && <div className="mt-3 text-xs text-emerald-400">{t("upd.latest", { v: info.version })}</div>}
      {info && hasNew && (
        <div className="mt-4 rounded-lg border border-amberwarm-500/50 bg-obsidian-850 p-4">
          <div className="text-xs text-slate-100 font-semibold">{t("upd.available", { v: info.version })}</div>
          {info.notes && <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap text-[11px] text-slate-400 font-sans">{info.notes}</pre>}
          <div className="mt-3 flex items-center gap-2">
            {info.assetUrl ? (
              <button onClick={install} disabled={busy !== ""} className="px-3 py-1.5 rounded-lg bg-amberwarm-500 hover:bg-amberwarm-400 text-[#090A0D] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50">
                <Download size={12} /> {busy === "install" ? t("upd.installing") : t("upd.install")}
              </button>
            ) : <span className="text-[11px] text-slate-500">{t("upd.noAsset")}</span>}
            {info.page && <button onClick={() => openUrl(info.page).catch((e) => notify(String(e)))} className="btn-s !px-3 !py-1.5">{t("upd.page")}</button>}
          </div>
          <div className="mt-2 text-[11px] text-slate-500">{t("upd.installHelp")}</div>
        </div>
      )}
    </SectionShell>
  );
}
