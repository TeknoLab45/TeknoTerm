import { useEffect, useState } from "react";
import { FileText, Pencil, Save } from "../lib/icons";
import { Modal, useDialogs } from "./Dialogs";
import { tj, useT } from "../lib/i18n";

interface Props {
  path: string;
  content: string;
  readOnly: boolean;
  onSave: (content: string) => Promise<void>;
  onClose: () => void;
}

export default function EditorDialog({ path, content, readOnly: ro, onSave, onClose }: Props) {
  const t = useT();
  const { confirm } = useDialogs();
  const [text, setText] = useState(content);
  const [saved, setSaved] = useState(content);
  const [readOnly, setReadOnly] = useState(ro);
  const [saving, setSaving] = useState(false);
  const dirty = text !== saved;
  const i = path.lastIndexOf("/");
  const name = path.slice(i + 1);
  const dir = path.slice(0, i) || "/";

  const save = async () => {
    if (readOnly || saving || !dirty) return;
    setSaving(true);
    try {
      await onSave(text);
      setSaved(text);
    } catch {
      /* hata onSave içinde bildirildi */
    } finally {
      setSaving(false);
    }
  };

  const close = async () => {
    if (dirty && !(await confirm({ title: t("edit.unsavedTitle"), message: t("edit.unsavedMsg", { name }), confirmLabel: t("common.close"), danger: true }))) return;
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <Modal
      size="lg"
      onClose={close}
      title={
        <span className="flex items-center gap-2.5 min-w-0">
          <FileText size={15} className="text-accent shrink-0" />
          <span className="font-mono text-slate-100">{name}{dirty && <span className="text-accent"> •</span>}</span>
          <span className="font-mono text-xs text-slate-500 truncate font-normal">{dir}</span>
          {readOnly && <span className="text-[10px] px-1.5 py-0.5 rounded bg-obsidian-700 text-slate-400 font-normal">{t("edit.readOnly")}</span>}
        </span>
      }
    >
      <textarea
        value={text}
        readOnly={readOnly}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        className="block w-full h-96 bg-editor-bg font-mono text-xs leading-relaxed text-slate-200 outline-none resize-none p-3"
      />
      <div className="px-4 py-3 bg-obsidian-900 border-t border-obsidian-700 flex items-center justify-between rounded-b-xl">
        <span className="text-xs text-slate-400">{readOnly ? t("edit.useButton") : tj("edit.bakNote", { bak: <code>.bak</code> })}</span>
        <div className="flex gap-2">
          <button onClick={close} className="px-3 py-1.5 rounded-lg bg-obsidian-800 text-xs text-slate-300">{t("common.close")}</button>
          {readOnly ? (
            <button onClick={() => setReadOnly(false)} className="px-4 py-1.5 rounded-lg bg-obsidian-700 hover:bg-obsidian-600 text-xs text-slate-100 flex items-center gap-1.5"><Pencil size={13} /> {t("common.edit")}</button>
          ) : (
            <button onClick={save} disabled={!dirty || saving} className="px-4 py-1.5 rounded-lg bg-amberwarm-500 hover:bg-amberwarm-400 disabled:opacity-40 text-[#090A0D] font-semibold text-xs flex items-center gap-1.5">
              <Save size={13} /> {t("edit.saveSend")}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
