import { useCallback, useEffect, useRef, useState } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import {
  Download, Eye, File as FileIcon, FilePlus, Folder, FolderOpen, FolderPlus, Link2, Loader2, Pencil, RefreshCw,
  Shield, Trash2, Type, Upload,
} from "../lib/icons";
import type { SftpEntry } from "../types";
import {
  fmtSize, joinPath, parentPath, sftpChmod, sftpDownload, sftpList, sftpMkdir, sftpReadText,
  sftpRemove, sftpRename, sftpUpload, sftpWriteText,
} from "../lib/api";
import { getSettings, useSettings } from "../lib/settings";
import { useDialogs } from "./Dialogs";
import { useMenu, type MenuItem } from "./ContextMenu";
import EditorDialog from "./EditorDialog";
import PermsDialog from "./PermsDialog";
import { tj, useT } from "../lib/i18n";

interface Props {
  sid: string | null;
  active: boolean;
  visible: boolean;
  notify: (msg: string) => void;
}

const MAX_EDIT = 1024 * 1024;

export default function SftpPanel({ sid, active, visible, notify }: Props) {
  const t = useT();
  const validName = (v: string) => (v.includes("/") ? t("sftp.nameSlash") : null);
  const { confirm, prompt } = useDialogs();
  const openMenu = useMenu();
  const [path, setPath] = useState("");
  const [entries, setEntries] = useState<SftpEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [pathEdit, setPathEdit] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ path: string; content: string; readOnly: boolean } | null>(null);
  const [perms, setPerms] = useState<SftpEntry | null>(null);
  const req = useRef(0);
  const loadedFor = useRef<string | null>(null);

  const load = useCallback(
    async (p: string): Promise<boolean> => {
      if (!sid) return false;
      const my = ++req.current;
      setBusy(true);
      try {
        const r = await sftpList(sid, p);
        if (my !== req.current) return false; // eski yanıt yenisinin üstüne yazmaz
        setPath(r.path);
        setEntries(r.entries);
        setSelected(null);
        return true;
      } catch (e) {
        if (my === req.current) notify(`SFTP: ${String(e)}`);
        return false;
      } finally {
        if (my === req.current) setBusy(false);
      }
    },
    [sid, notify],
  );

  // Panel ilk kez görünür olduğunda (ve yeni oturumda) yükle
  useEffect(() => {
    if (sid && visible && loadedFor.current !== sid) {
      loadedFor.current = sid;
      load(path || ".");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sid, visible]);

  const run = async (label: string, fn: () => Promise<void>) => {
    try {
      await fn();
      if (label) notify(label);
      return true;
    } catch (e) {
      notify(String(e));
      return false;
    }
  };

  const full = (n: string) => joinPath(path, n);

  const upload = async (locals: string[]) => {
    if (!sid) return;
    for (const l of locals) {
      const name = l.split(/[\\/]/).pop()!;
      await run(t("sftp.uploaded", { name }), () => sftpUpload(sid, l, full(name)));
    }
    load(path);
  };

  const pickUpload = async () => {
    const sel = await open({ multiple: true });
    if (sel) await upload(Array.isArray(sel) ? sel : [sel]);
  };

  // Windows Gezgini'nden sürükle-bırak (yalnızca aktif ve görünür panel)
  useEffect(() => {
    if (!active || !visible || !sid) return;
    let un: (() => void) | undefined;
    getCurrentWebview()
      .onDragDropEvent((ev) => {
        if (ev.payload.type === "drop") upload(ev.payload.paths);
      })
      .then((u) => (un = u));
    return () => un?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, visible, sid, path]);

  const download = async (e: SftpEntry) => {
    if (!sid) return;
    const dest = await save({ defaultPath: e.name });
    if (dest) run(t("sftp.downloaded", { name: e.name }), () => sftpDownload(sid, full(e.name), dest));
  };

  const remove = async (e: SftpEntry) => {
    if (!sid) return;
    const ok = !getSettings().files.confirmDelete || await confirm({
      title: e.isDir ? t("sftp.delDirTitle") : t("sftp.delFileTitle"),
      message: <>{tj("sftp.delMsg", { name: <b className="font-mono text-slate-100">{e.name}</b> })}{e.isDir && " " + t("sftp.delDirNote")}</>,
      danger: true,
    });
    if (!ok) return;
    try {
      await sftpRemove(sid, full(e.name), e.isDir);
      notify(t("sftp.deleted"));
    } catch (err) {
      notify(e.isDir ? t("sftp.delDirFail") : String(err));
    }
    load(path);
  };

  const rename = async (e: SftpEntry) => {
    if (!sid) return;
    const n = await prompt({ title: t("sftp.rename"), initial: e.name, validate: validName });
    if (!n || n === e.name) return;
    if (await run(t("sftp.renamed"), () => sftpRename(sid, full(e.name), full(n)))) load(path);
  };

  const mkdir = async () => {
    if (!sid) return;
    const n = await prompt({ title: t("sftp.newDir"), label: t("sftp.dirName"), validate: (v) => validName(v) ?? (entries.some((x) => x.name === v) ? t("sftp.nameExists") : null) });
    if (!n) return;
    if (await run(t("sftp.dirCreated"), () => sftpMkdir(sid, full(n)))) load(path);
  };

  const newFile = async () => {
    if (!sid) return;
    const n = await prompt({ title: t("sftp.newFile"), label: t("sftp.fileName"), validate: (v) => validName(v) ?? (entries.some((x) => x.name === v) ? t("sftp.nameExists") : null) });
    if (!n) return;
    if (await run(t("sftp.fileCreated"), () => sftpWriteText(sid, full(n), ""))) load(path);
  };

  const view = async (e: SftpEntry, readOnly: boolean) => {
    if (!sid) return;
    if (e.size > MAX_EDIT) return notify(t("sftp.tooBig"));
    try {
      setEditor({ path: full(e.name), content: await sftpReadText(sid, full(e.name)), readOnly });
    } catch (err) {
      notify(String(err));
    }
  };

  const copyPath = (p: string) => writeText(p).then(() => notify(t("sftp.pathCopied"))).catch(() => notify(t("sftp.clipFail")));

  const openEntry = (e: SftpEntry) => (e.isDir ? load(full(e.name)) : view(e, false));

  const rowMenu = (e: SftpEntry): MenuItem[] => [
    ...(e.isDir
      ? [{ label: t("sftp.open"), icon: <FolderOpen size={13} />, shortcut: "Enter", onClick: () => load(full(e.name)) } as MenuItem]
      : [
          { label: t("sftp.view"), icon: <Eye size={13} />, onClick: () => view(e, true) } as MenuItem,
          { label: t("common.edit"), icon: <Pencil size={13} />, shortcut: "Enter", onClick: () => view(e, false) } as MenuItem,
          { label: t("sftp.download"), icon: <Download size={13} />, onClick: () => download(e) } as MenuItem,
        ]),
    { label: t("sftp.rename"), icon: <Type size={13} />, shortcut: "F2", onClick: () => rename(e) },
    { label: t("sftp.perms"), icon: <Shield size={13} />, onClick: () => setPerms(e) },
    { label: t("sftp.copyPath"), icon: <Link2 size={13} />, onClick: () => copyPath(full(e.name)) },
    "sep",
    { label: t("common.delete"), icon: <Trash2 size={13} />, shortcut: "Del", danger: true, onClick: () => remove(e) },
  ];

  const emptyMenu = (): MenuItem[] => [
    { label: t("sftp.newDir"), icon: <FolderPlus size={13} />, onClick: mkdir },
    { label: t("sftp.newFile"), icon: <FilePlus size={13} />, onClick: newFile },
    { label: t("sftp.uploadDots"), icon: <Upload size={13} />, onClick: pickUpload },
    "sep",
    { label: t("sess.refresh"), icon: <RefreshCw size={13} />, onClick: () => load(path) },
    { label: t("sftp.copyPath"), icon: <Link2 size={13} />, onClick: () => copyPath(path) },
  ];

  const showHidden = useSettings().files.showHidden;
  const sorted = entries.filter((x) => showHidden || !x.name.startsWith(".")).sort((a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name));
  const sel = sorted.find((x) => x.name === selected) ?? null;
  const crumbs = path.split("/").filter(Boolean);

  const onListKey = (ev: React.KeyboardEvent) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      const i = sorted.findIndex((x) => x.name === selected);
      const n = Math.max(0, Math.min(sorted.length - 1, i + (ev.key === "ArrowDown" ? 1 : -1)));
      if (sorted[n]) setSelected(sorted[n].name);
    } else if (sel && ev.key === "Enter") openEntry(sel);
    else if (sel && ev.key === "Delete") remove(sel);
    else if (sel && ev.key === "F2") rename(sel);
  };

  const submitPath = async (v: string) => {
    setPathEdit(null);
    const val = v.trim();
    if (val && val !== path) await load(val);
  };

  return (
    <section
      className="w-full flex flex-col bg-obsidian-850/50 min-w-0 min-h-[220px]"
      onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") { e.preventDefault(); setPathEdit(path); } }}
    >
      <div className="h-8 bg-obsidian-850/90 border-b border-obsidian-700/70 px-3 flex items-center justify-between shrink-0">
        <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5"><Folder size={13} className="text-accent" /> {t("sftp.title")}</span>
        <div className="flex items-center gap-1.5">
          <button onClick={pickUpload} className="btn-s flex items-center gap-1"><Upload size={11} /> {t("sftp.upload")}</button>
          <button onClick={mkdir} className="btn-s flex items-center gap-1"><FolderPlus size={11} /> {t("sftp.folder")}</button>
          <button onClick={() => load(path)} className="ico" title={t("sess.refresh")}><RefreshCw size={13} /></button>
        </div>
      </div>
      <div className="px-3 py-2 bg-obsidian-900/60 border-b border-obsidian-700/60 flex items-center justify-between gap-2 shrink-0">
        {pathEdit !== null ? (
          <input
            autoFocus
            value={pathEdit}
            onChange={(e) => setPathEdit(e.target.value)}
            onFocus={(e) => e.target.select()}
            onBlur={() => setPathEdit(null)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitPath(pathEdit);
              if (e.key === "Escape") setPathEdit(null);
            }}
            placeholder={t("sftp.pathPh")}
            className="inp font-mono !py-1"
          />
        ) : (
          <div
            onClick={(e) => { if (e.target === e.currentTarget) setPathEdit(path); }}
            className="flex-1 flex items-center gap-1 font-mono text-xs text-slate-300 overflow-x-auto cursor-text"
            title={t("sftp.pathTip")}
          >
            <button onClick={() => load("/")} className="hover:text-accent">/</button>
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1">
                <button onClick={() => load("/" + crumbs.slice(0, i + 1).join("/"))} className="hover:text-accent">{c}</button>
                {i < crumbs.length - 1 && <span className="text-slate-600">/</span>}
              </span>
            ))}
          </div>
        )}
        <span className="text-[11px] text-slate-500 shrink-0">{t("sftp.items", { n: entries.length })}</span>
      </div>
      <div className="grid grid-cols-12 px-3 py-1.5 bg-obsidian-850/40 border-b border-obsidian-700/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500 shrink-0">
        <div className="col-span-6">{t("common.name")}</div>
        <div className="col-span-2 text-right">{t("sftp.size")}</div>
        <div className="col-span-2 text-center">{t("sftp.perm")}</div>
        <div className="col-span-2 text-right">{t("sftp.actions")}</div>
      </div>
      <div className="flex-1 relative min-h-0">
        <div
          tabIndex={0}
          onKeyDown={onListKey}
          onContextMenu={(e) => openMenu(e, emptyMenu())}
          onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}
          className="absolute inset-0 overflow-y-auto divide-y divide-obsidian-700/30 outline-none"
        >
          {path !== "/" && path !== "" && (
            <div onDoubleClick={() => load(parentPath(path))} onClick={() => load(parentPath(path))} className="px-3 py-1.5 text-xs hover:bg-obsidian-800/60 cursor-pointer font-mono text-slate-400 flex items-center gap-2">
              <Folder size={14} className="text-slate-500" /> ..
            </div>
          )}
          {sorted.map((e) => (
            <div
              key={e.name}
              onClick={() => setSelected(e.name)}
              onDoubleClick={() => openEntry(e)}
              onContextMenu={(ev) => { setSelected(e.name); openMenu(ev, rowMenu(e)); }}
              className={`group grid grid-cols-12 items-center px-3 py-1.5 text-xs cursor-pointer border-l-2 ${
                selected === e.name ? "bg-obsidian-700/60 border-amberwarm-500" : "border-transparent hover:bg-obsidian-800/60"
              }`}
            >
              <div className="col-span-6 truncate font-mono text-slate-200 flex items-center gap-2">
                {e.isDir ? <Folder size={14} className="text-accent shrink-0" /> : <FileIcon size={14} className="text-slate-500 shrink-0" />}
                <span className="truncate">{e.name}</span>
              </div>
              <div className="col-span-2 text-right font-mono text-slate-400">{e.isDir ? "-" : fmtSize(e.size)}</div>
              <div className="col-span-2 text-center font-mono text-[10px] text-slate-500">{e.perm}</div>
              <div className="col-span-2 flex justify-end gap-0.5 opacity-0 group-hover:opacity-100 transition">
                {!e.isDir && <button title={t("common.edit")} onClick={(ev) => { ev.stopPropagation(); view(e, false); }} className="ico"><Pencil size={12} /></button>}
                {!e.isDir && <button title={t("sftp.download")} onClick={(ev) => { ev.stopPropagation(); download(e); }} className="ico"><Download size={12} /></button>}
                <button title={t("common.delete")} onClick={(ev) => { ev.stopPropagation(); remove(e); }} className="ico hover:text-danger"><Trash2 size={12} /></button>
              </div>
            </div>
          ))}
          {!busy && sorted.length === 0 && <div className="p-6 text-center text-xs text-slate-500">{t("sftp.emptyDir")}</div>}
        </div>
        {busy && (
          <div className="absolute inset-0 bg-obsidian-900/60 flex items-center justify-center pointer-events-none">
            <Loader2 size={22} className="animate-spin text-accent" />
          </div>
        )}
      </div>
      <div className="m-2.5 p-2.5 rounded-lg border border-dashed border-obsidian-700 text-center shrink-0">
        <p className="text-[11px] text-slate-400">{tj("sftp.dropHint", { pick: <button onClick={pickUpload} className="text-accent underline">{t("sftp.pickLocal")}</button> })}</p>
      </div>

      {editor && sid && (
        <EditorDialog
          path={editor.path}
          content={editor.content}
          readOnly={editor.readOnly}
          onClose={() => { setEditor(null); load(path); }}
          onSave={async (c) => {
            try {
              await sftpWriteText(sid, editor.path, c);
              notify(t("sftp.saved"));
            } catch (e) {
              notify(String(e));
              throw e;
            }
          }}
        />
      )}
      {perms && sid && (
        <PermsDialog
          name={perms.name}
          mode={perms.mode}
          onClose={() => setPerms(null)}
          onApply={async (m) => {
            const e = perms;
            setPerms(null);
            if (await run(t("sftp.permsUpdated"), () => sftpChmod(sid, full(e.name), m))) load(path);
          }}
        />
      )}
    </section>
  );
}
