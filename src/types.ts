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
  /** "local": bu bilgisayarın kabuğu (SSH değil). Yoksa SSH sekmesi. */
  kind?: "local";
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

/* ------------------------------------------------------------------ Ayarlar */
export interface Settings {
  general: { lang: "tr" | "en"; startup: "empty" | "dashboard"; confirmClose: boolean; checkUpdates: boolean };
  appearance: { scale: 90 | 100 | 110 | 125; sidebarOpen: boolean; reduceMotion: boolean; ambient: boolean };
  terminal: {
    fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number;
    cursorStyle: "block" | "underline" | "bar"; cursorBlink: boolean; scrollback: number;
    colorScheme: "auto" | "dracula" | "nord" | "solarized"; copyOnSelect: boolean;
    rightClick: "menu" | "paste"; bell: "off" | "visual";
    localShell: "auto" | "powershell" | "pwsh" | "cmd";
  };
  connection: {
    refreshSec: 1 | 2 | 3 | 4 | 5 | 10; snippetTimeout: number;
    newHostUser: string; newHostPort: number; newHostGroup: string; confirmMultiline: boolean;
  };
  files: { showHidden: boolean; confirmDelete: boolean };
}
export type SettingsSection = keyof Settings;

export interface KnownHostInfo { key: string; fingerprint: string }
