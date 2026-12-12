import { useState } from "react";
import { Checkbox } from "./form";
import { Modal } from "./Dialogs";
import { useT } from "../lib/i18n";


export default function PermsDialog({ name, mode, onApply, onClose }: {
  name: string; mode: number; onApply: (mode: number) => void; onClose: () => void;
}) {
  const t = useT();
  const ROWS = [t("perm.owner"), t("perm.group"), t("perm.other")];
  const COLS = [t("perm.read"), t("perm.write"), t("common.run")];
  const [m, setM] = useState(mode & 0o777);
  const [text, setText] = useState((mode & 0o777).toString(8).padStart(3, "0"));
  const bit = (r: number, c: number) => 1 << (2 - c) << ((2 - r) * 3);

  const toggle = (r: number, c: number) => {
    const n = m ^ bit(r, c);
    setM(n);
    setText(n.toString(8).padStart(3, "0"));
  };
  const onText = (v: string) => {
    setText(v);
    if (/^[0-7]{3,4}$/.test(v)) setM(parseInt(v, 8) & 0o777);
  };

  return (
    <Modal title={t("perm.title", { name })} size="sm" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onApply(m); }} className="p-4 space-y-4 text-xs">
        <table className="w-full text-center">
          <thead>
            <tr className="text-slate-500"><th /> {COLS.map((c) => <th key={c} className="font-medium pb-2">{c}</th>)}</tr>
          </thead>
          <tbody>
            {ROWS.map((r, ri) => (
              <tr key={r}>
                <td className="text-left text-slate-300 py-1">{r}</td>
                {COLS.map((c, ci) => (
                  <td key={c}><Checkbox checked={(m & bit(ri, ci)) !== 0} onChange={() => toggle(ri, ci)} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <label className="flex items-center gap-3 text-slate-400">
          {t("perm.octal")}
          <input className="inp w-24 font-mono" value={text} maxLength={4} onChange={(e) => onText(e.target.value)} />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg bg-obsidian-800 text-slate-300">{t("common.cancel")}</button>
          <button type="submit" className="px-4 py-2 rounded-lg bg-amberwarm-500 hover:bg-amberwarm-400 text-[#090A0D] font-semibold">{t("perm.apply")}</button>
        </div>
      </form>
    </Modal>
  );
}
