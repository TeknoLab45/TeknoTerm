import { useEffect, useState } from "react";
import { FileText, Pencil, Save } from "lucide-react";
import { Modal, useDialogs } from "./Dialogs";

interface Props {
  path: string;
  content: string;
  readOnly: boolean;
  onSave: (content: string) => Promise<void>;
  onClose: () => void;
}

export default function EditorDialog({ path, content, readOnly: ro, onSave, onClose }: Props) {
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
    if (dirty && !(await confirm({ title: "Kaydedilmemiş değişiklik", message: `${name} dosyasındaki değişiklikler kaydedilmedi. Yine de kapatılsın mı?`, confirmLabel: "Kapat", danger: true }))) return;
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
          <FileText size={15} className="text-amberwarm-400 shrink-0" />
          <span className="font-mono text-slate-100">{name}{dirty && <span className="text-amberwarm-400"> •</span>}</span>
          <span className="font-mono text-xs text-slate-500 truncate font-normal">{dir}</span>
          {readOnly && <span className="text-[10px] px-1.5 py-0.5 rounded bg-obsidian-700 text-slate-400 font-normal">salt okunur</span>}
        </span>
      }
    >
      <textarea
        value={text}
        readOnly={readOnly}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        className="block w-full h-96 bg-[#090b0e] font-mono text-xs leading-relaxed text-emerald-300 outline-none resize-none p-3"
      />
      <div className="px-4 py-3 bg-obsidian-900 border-t border-obsidian-700 flex items-center justify-between rounded-b-xl">
        <span className="text-xs text-slate-400">{readOnly ? "Düzenlemek için sağdaki butonu kullanın" : <>Kayıtta <code>.bak</code> yedeği alınır · Ctrl+S</>}</span>
        <div className="flex gap-2">
          <button onClick={close} className="px-3 py-1.5 rounded-lg bg-obsidian-800 text-xs text-slate-300">Kapat</button>
          {readOnly ? (
            <button onClick={() => setReadOnly(false)} className="px-4 py-1.5 rounded-lg bg-obsidian-700 hover:bg-obsidian-600 text-xs text-slate-100 flex items-center gap-1.5"><Pencil size={13} /> Düzenle</button>
          ) : (
            <button onClick={save} disabled={!dirty || saving} className="px-4 py-1.5 rounded-lg bg-amberwarm-500 hover:bg-amberwarm-400 disabled:opacity-40 text-obsidian-950 font-semibold text-xs flex items-center gap-1.5">
              <Save size={13} /> Kaydet & Sunucuya Gönder
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
