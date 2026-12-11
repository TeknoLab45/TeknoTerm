import { useCallback, useEffect, useState } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import type { SftpEntry } from "../types";
import {
  fmtSize, joinPath, parentPath, sftpDownload, sftpList, sftpMkdir, sftpReadText,
  sftpRemove, sftpRename, sftpUpload, sftpWriteText,
} from "../lib/api";

interface Props {
  sid: string | null;
  active: boolean;
  notify: (msg: string) => void;
}

const MAX_EDIT = 1024 * 1024;

export default function SftpPanel({ sid, active, notify }: Props) {
  const [path, setPath] = useState("");
  const [entries, setEntries] = useState<SftpEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [editor, setEditor] = useState<{ path: string; content: string } | null>(null);

  const load = useCallback(
    async (p: string) => {
      if (!sid) return;
      setBusy(true);
      try {
        const r = await sftpList(sid, p);
        setPath(r.path);
        setEntries(r.entries);
      } catch (e) {
        notify(`SFTP: ${String(e)}`);
      } finally {
        setBusy(false);
      }
    },
    [sid, notify],
  );

  useEffect(() => {
    if (sid) load(path || ".");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sid]);

  const run = async (label: string, fn: () => Promise<void>) => {
    try {
      await fn();
      notify(label);
    } catch (e) {
      notify(String(e));
    }
  };

  const upload = async (locals: string[]) => {
    if (!sid) return;
    for (const l of locals) {
      const name = l.split(/[\\/]/).pop()!;
      await run(`Yüklendi: ${name}`, () => sftpUpload(sid, l, joinPath(path, name)));
    }
    load(path);
  };

  const pickUpload = async () => {
    const sel = await open({ multiple: true });
    if (!sel) return;
    await upload(Array.isArray(sel) ? sel : [sel]);
  };

  // Windows Gezgini'nden sürükle-bırak (yalnızca aktif sekme)
  useEffect(() => {
    if (!active || !sid) return;
    let un: (() => void) | undefined;
    getCurrentWebview()
      .onDragDropEvent((ev) => {
        if (ev.payload.type === "drop") upload(ev.payload.paths);
      })
      .then((u) => (un = u));
    return () => un?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, sid, path]);

  const download = async (e: SftpEntry) => {
    if (!sid) return;
    const dest = await save({ defaultPath: e.name });
    if (dest) run(`İndirildi: ${e.name}`, () => sftpDownload(sid, joinPath(path, e.name), dest));
  };

  const remove = async (e: SftpEntry) => {
    if (!sid || !confirm(`${e.name} silinsin mi?`)) return;
    await run("Silindi", () => sftpRemove(sid, joinPath(path, e.name), e.isDir));
    load(path);
  };

  const rename = async (e: SftpEntry) => {
    const n = prompt("Yeni ad", e.name);
    if (!sid || !n || n === e.name) return;
    await run("Yeniden adlandırıldı", () => sftpRename(sid, joinPath(path, e.name), joinPath(path, n)));
    load(path);
  };

  const mkdir = async () => {
    const n = prompt("Klasör adı");
    if (!sid || !n) return;
    await run("Klasör oluşturuldu", () => sftpMkdir(sid, joinPath(path, n)));
    load(path);
  };

  const edit = async (e: SftpEntry) => {
    if (!sid) return;
    if (e.size > MAX_EDIT) return notify("Dosya 1 MB'den büyük, editörde açılamaz");
    try {
      setEditor({ path: joinPath(path, e.name), content: await sftpReadText(sid, joinPath(path, e.name)) });
    } catch (err) {
      notify(String(err));
    }
  };

  const crumbs = path.split("/").filter(Boolean);
  const sorted = [...entries].sort((a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name));

  return (
    <section className="w-full lg:w-[44%] flex flex-col bg-obsidian-850/50 min-w-0 min-h-[220px]">
      <div className="h-8 bg-obsidian-850/90 border-b border-obsidian-700/70 px-3 flex items-center justify-between shrink-0">
        <span className="text-xs font-semibold text-slate-200">Dosya Yöneticisi (SFTP)</span>
        <div className="flex items-center gap-1.5">
          <button onClick={pickUpload} className="btn-s">Yükle</button>
          <button onClick={mkdir} className="btn-s">Yeni klasör</button>
          <button onClick={() => load(path)} className="btn-s" title="Yenile">⟳</button>
        </div>
      </div>
      <div className="px-3 py-2 bg-obsidian-900/60 border-b border-obsidian-700/60 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 font-mono text-xs text-slate-300 overflow-x-auto">
          <button onClick={() => load("/")} className="hover:text-amberwarm-400">/</button>
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1">
              <button onClick={() => load("/" + crumbs.slice(0, i + 1).join("/"))} className="hover:text-amberwarm-400">{c}</button>
              {i < crumbs.length - 1 && <span className="text-slate-600">/</span>}
            </span>
          ))}
        </div>
        <span className="text-[11px] text-slate-500 shrink-0">{busy ? "…" : `${entries.length} öğe`}</span>
      </div>
      <div className="grid grid-cols-12 px-3 py-1.5 bg-obsidian-850/40 border-b border-obsidian-700/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500 shrink-0">
        <div className="col-span-6">Ad</div>
        <div className="col-span-2 text-right">Boyut</div>
        <div className="col-span-2 text-center">İzin</div>
        <div className="col-span-2 text-right">İşlem</div>
      </div>
      <div className="flex-1 overflow-y-auto divide-y divide-obsidian-700/30">
        {path !== "/" && path !== "" && (
          <div onDoubleClick={() => load(parentPath(path))} className="grid grid-cols-12 px-3 py-1.5 text-xs hover:bg-obsidian-800/60 cursor-pointer">
            <div className="col-span-12 font-mono text-slate-400">📁 ..</div>
          </div>
        )}
        {sorted.map((e) => (
          <div
            key={e.name}
            onDoubleClick={() => (e.isDir ? load(joinPath(path, e.name)) : edit(e))}
            className="group grid grid-cols-12 items-center px-3 py-1.5 text-xs hover:bg-obsidian-800/60 cursor-pointer"
          >
            <div className="col-span-6 truncate font-mono text-slate-200">{e.isDir ? "📁" : "📄"} {e.name}</div>
            <div className="col-span-2 text-right font-mono text-slate-400">{e.isDir ? "-" : fmtSize(e.size)}</div>
            <div className="col-span-2 text-center font-mono text-[10px] text-slate-500">{e.perm}</div>
            <div className="col-span-2 flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition">
              {!e.isDir && <button title="Düzenle" onClick={() => edit(e)} className="ico">✎</button>}
              {!e.isDir && <button title="İndir" onClick={() => download(e)} className="ico">⬇</button>}
              <button title="Yeniden adlandır" onClick={() => rename(e)} className="ico">Aa</button>
              <button title="Sil" onClick={() => remove(e)} className="ico hover:text-rose-400">✕</button>
            </div>
          </div>
        ))}
      </div>
      <div className="m-2.5 p-2.5 rounded-lg border border-dashed border-obsidian-700 text-center shrink-0">
        <p className="text-[11px] text-slate-400">Windows Gezgini'nden dosya sürükleyip bırakın veya <button onClick={pickUpload} className="text-amberwarm-400 underline">bilgisayardan seçin</button></p>
      </div>

      {editor && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-obsidian-850 border border-obsidian-700 rounded-xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[85vh] animate-panel">
            <div className="px-4 py-3 border-b border-obsidian-700 font-mono text-sm text-slate-100">{editor.path}</div>
            <textarea
              value={editor.content}
              onChange={(e) => setEditor({ ...editor, content: e.target.value })}
              spellCheck={false}
              className="h-96 bg-[#090b0e] font-mono text-xs leading-relaxed text-emerald-300 outline-none resize-none p-3"
            />
            <div className="px-4 py-3 bg-obsidian-900 border-t border-obsidian-700 flex items-center justify-between rounded-b-xl">
              <span className="text-xs text-slate-400">Kayıtta <code>.bak</code> yedeği alınır</span>
              <div className="flex gap-2">
                <button onClick={() => setEditor(null)} className="px-3 py-1.5 rounded-lg bg-obsidian-800 text-xs text-slate-300">Vazgeç</button>
                <button
                  onClick={async () => {
                    if (!sid) return;
                    await run("Kaydedildi", () => sftpWriteText(sid, editor.path, editor.content));
                    setEditor(null);
                    load(path);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-amberwarm-500 hover:bg-amberwarm-400 text-obsidian-950 font-semibold text-xs"
                >
                  Kaydet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
