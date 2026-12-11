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
}

export interface Snippet {
  id: string;
  name: string;
  command: string;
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
  mtime: number;
}

export interface Tab {
  id: string;
  host: Host;
  secret?: string;
}
