export type AuthKind = "password" | "key";

export interface Host {
  id: string;
  name: string;
  group: string;
  host: string;
  port: number;
  user: string;
  auth: AuthKind;
  keyPath?: string;
  /** Keyring kaydının türü: sunucu parolası mı, anahtar parolası mı (yoksa auth'tan türetilir). */
  secretKind?: "password" | "passphrase";
}

export interface Snippet {
  id: string;
  name: string;
  command: string;
  /** Terminal altındaki hızlı çubukta göster (yoksa eski kayıtlar için açık sayılır). */
  quick?: boolean;
}

export interface Store {
  hosts: Host[];
  snippets: Snippet[];
}

export interface SftpEntry {
  name: string;
  isDir: boolean;
  size: number;
  perm: string;
  mode: number;
  mtime: number;
}

export interface Tab {
  id: string;
  host: Host;
  secret?: string;
  lastActiveAt: number;
}

export type Layout = "split" | "terminal" | "files";

export interface Stats {
  cpu: number | null;
  load: string;
  ram: string;
  ramPct: number;
  disk: string;
  diskPct: number;
  os: string;
  uptime: string;
  ping: number;
}
