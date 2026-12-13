import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { Host, KnownHostInfo, SftpEntry, Store } from "../types";

export const loadStore = () => invoke<Store>("store_load");
export const saveStore = (store: Store) => invoke<void>("store_save", { store });

export const secretSet = (id: string, secret: string) => invoke<void>("secret_set", { id, secret });
export const secretHas = (id: string) => invoke<boolean>("secret_has", { id });
export const secretDelete = (id: string) => invoke<void>("secret_delete", { id });

export const sshConnect = (host: Host, secret: string | null, cols: number, rows: number) =>
  invoke<string>("ssh_connect", { host, secret, cols, rows });
export const sshWrite = (sid: string, data: string) => invoke<void>("ssh_write", { sid, data });
export const sshResize = (sid: string, cols: number, rows: number) =>
  invoke<void>("ssh_resize", { sid, cols, rows });
export const sshDisconnect = (sid: string) => invoke<void>("ssh_disconnect", { sid });
export const localOpen = (shell: string, cols: number, rows: number) => invoke<string>("local_open", { shell, cols, rows });
export const localStart = (sid: string) => invoke<void>("local_start", { sid });
export const localWrite = (sid: string, data: string) => invoke<void>("local_write", { sid, data });
export const localResize = (sid: string, cols: number, rows: number) => invoke<void>("local_resize", { sid, cols, rows });
export const localClose = (sid: string) => invoke<void>("local_close", { sid });
export const sshExec = (sid: string, command: string) => invoke<string>("ssh_exec", { sid, command });

export const sftpList = (sid: string, path: string) => invoke<{ path: string; entries: SftpEntry[] }>("sftp_list", { sid, path });
export const sftpReadText = (sid: string, path: string) => invoke<string>("sftp_read_text", { sid, path });
export const sftpWriteText = (sid: string, path: string, content: string) =>
  invoke<void>("sftp_write_text", { sid, path, content });
export const sftpDownload = (sid: string, remote: string, local: string) =>
  invoke<void>("sftp_download", { sid, remote, local });
export const sftpUpload = (sid: string, local: string, remote: string) =>
  invoke<void>("sftp_upload", { sid, local, remote });
export const sftpRemove = (sid: string, path: string, isDir: boolean) =>
  invoke<void>("sftp_remove", { sid, path, isDir });
export const sftpMkdir = (sid: string, path: string) => invoke<void>("sftp_mkdir", { sid, path });
export const sftpChmod = (sid: string, path: string, mode: number) =>
  invoke<void>("sftp_chmod", { sid, path, mode });
export const sftpRename = (sid: string, from: string, to: string) =>
  invoke<void>("sftp_rename", { sid, from, to });

export function onSshData(sid: string, cb: (bytes: Uint8Array) => void): Promise<UnlistenFn> {
  return listen<string>(`ssh-data-${sid}`, (e) => {
    const bin = atob(e.payload);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    cb(out);
  });
}
export const onSshClose = (sid: string, cb: () => void) => listen(`ssh-close-${sid}`, () => cb());

export const uid = () => crypto.randomUUID();

export function joinPath(dir: string, name: string) {
  return dir === "/" ? `/${name}` : `${dir.replace(/\/$/, "")}/${name}`;
}
export function parentPath(p: string) {
  const parts = p.split("/").filter(Boolean);
  parts.pop();
  return "/" + parts.join("/");
}
export function fmtSize(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export interface ExecResult { status: "done" | "timeout" | "cancelled"; exitCode: number | null }
export const sshRun = (key: string, host: Host, command: string, timeoutSecs: number) =>
  invoke<ExecResult>("ssh_run", { key, host, command, timeoutSecs });
export const sshRunCancel = (key: string) => invoke<void>("ssh_run_cancel", { key });
export function onExecData(key: string, cb: (bytes: Uint8Array) => void): Promise<UnlistenFn> {
  return listen<string>(`exec-data-${key}`, (e) => {
    const bin = atob(e.payload);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    cb(out);
  });
}

export const monitorStart = (key: string, host: Host, intervalMs: number) =>
  invoke<void>("monitor_start", { key, host, intervalMs });
export const monitorStop = (key: string) => invoke<void>("monitor_stop", { key });
export const onMonData = (key: string, cb: (p: { out: string; ms: number }) => void) =>
  listen<{ out: string; ms: number }>(`mon-data-${key}`, (e) => cb(e.payload));
export const onMonErr = (key: string, cb: (msg: string) => void) => listen<string>(`mon-err-${key}`, (e) => cb(String(e.payload)));

export const openUrl = (url: string) => invoke<void>("open_url", { url });

export const sshTest = (host: Host, secret: string | null, useStored: boolean) =>
  invoke<number>("ssh_test", { host, secret, useStored });

export const knownHostsList = () => invoke<KnownHostInfo[]>("known_hosts_list");
export const knownHostsDelete = (key: string) => invoke<void>("known_hosts_delete", { key });
export const openDataDir = () => invoke<void>("open_data_dir");

export interface UpdateInfo { version: string; tag: string; notes: string; page: string; assetUrl: string | null; assetName: string | null }
export const updateCheck = () => invoke<UpdateInfo>("update_check");
export const updateInstall = (url: string) => invoke<void>("update_install", { url });

/* ------------------------------------------------------------------ Yedekleme */
export interface BackupInfo {
  payload: Record<string, unknown>;
  hasSecrets: boolean;
  secretCount: number;
  keyFileCount: number;
}
export const backupExport = (
  path: string, payload: Record<string, unknown>, secretIds: string[],
  includeKeyFiles: boolean, includeKnownHosts: boolean, passphrase: string | null,
) => invoke<{ sealed: number; missingKeyFiles: number }>("backup_export", {
  path, payload, secretIds, includeKeyFiles, includeKnownHosts, passphrase,
});
export const backupRead = (path: string) => invoke<BackupInfo>("backup_read", { path });
export const backupCheckPassphrase = (path: string, passphrase: string) =>
  invoke<void>("backup_check_passphrase", { path, passphrase });
export const backupImportSecrets = (path: string, passphrase: string, idMap: Record<string, string>) =>
  invoke<{ restored: number; keyPaths: Record<string, string> }>("backup_import_secrets", { path, passphrase, idMap });
export const knownHostsImport = (entries: Record<string, string>, replace: boolean) =>
  invoke<number>("known_hosts_import", { entries, replace });
