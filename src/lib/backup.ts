import { getVersion } from "@tauri-apps/api/app";
import type { AuthKind, Host, Snippet, Store } from "../types";
import { uid } from "./api";
import { getSettings } from "./settings";
import { getMode } from "./theme";

/** Dışa aktarma penceresinde seçilenler. */
export interface ExportChoice {
  snippets: boolean;
  hosts: boolean;
  knownHosts: boolean;
  /** Yalnız `hosts` ile anlamlı: keyring parolaları (şifreli) */
  secrets: boolean;
  keyFiles: boolean;
}

/** Rust'a gidecek (gizli bilgi içermeyen) yedek gövdesi. `secrets` ve `knownHosts` Rust'ta eklenir. */
export async function buildPayload(store: Store, c: ExportChoice): Promise<Record<string, unknown>> {
  const p: Record<string, unknown> = {
    app: await getVersion().catch(() => ""),
    createdAt: new Date().toISOString(),
    settings: getSettings(),
    theme: getMode(),
  };
  if (c.snippets) p.snippets = store.snippets;
  if (c.hosts) p.hosts = store.hosts;
  return p;
}

export const backupFileName = () => {
  const d = new Date();
  const p2 = (n: number) => String(n).padStart(2, "0");
  return `teknoterm-yedek-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}.teknoterm.json`;
};

/* ------------------------------------------------------------------ Doğrulama */
const isStr = (v: unknown, min: number, max: number): v is string => typeof v === "string" && v.length >= min && v.length <= max;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Dosyadan gelen sunucu kaydını doğrular; geçersizse null. Bilinmeyen alanlar atılır. */
export function validateHost(raw: unknown): Host | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const port = r.port;
  if (!isStr(r.name, 1, 120) || !isStr(r.host, 1, 255) || !isStr(r.user, 0, 64)) return null;
  if (typeof port !== "number" || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  if (r.auth !== "password" && r.auth !== "key") return null;
  if (r.group !== undefined && !isStr(r.group, 0, 64)) return null;
  if (r.keyPath !== undefined && !isStr(r.keyPath, 0, 500)) return null;
  const h: Host = {
    id: typeof r.id === "string" && ID_RE.test(r.id) ? r.id : uid(),
    name: r.name, group: (r.group as string | undefined) ?? "", host: r.host, port, user: r.user, auth: r.auth as AuthKind,
  };
  if (r.keyPath) h.keyPath = r.keyPath as string;
  if (r.secretKind === "password" || r.secretKind === "passphrase") h.secretKind = r.secretKind;
  return h;
}

export function validateSnippet(raw: unknown): Snippet | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!isStr(r.name, 1, 120) || !isStr(r.command, 0, 100_000)) return null;
  const s: Snippet = { id: typeof r.id === "string" && ID_RE.test(r.id) ? r.id : uid(), name: r.name, command: r.command };
  if (typeof r.quick === "boolean") s.quick = r.quick;
  return s;
}

function validateList<T>(raw: unknown, f: (x: unknown) => T | null): { ok: T[]; skipped: number } {
  const arr = Array.isArray(raw) ? raw : [];
  const ok: T[] = [];
  for (const x of arr) { const v = f(x); if (v) ok.push(v); }
  return { ok, skipped: arr.length - ok.length };
}

/** Yedeğin önizlemesi: geçerli kayıtlar ve atlananların sayısı. */
export interface Incoming {
  settings: unknown | null;
  theme: "dark" | "light" | "system" | null;
  hosts: Host[] | null;
  snippets: Snippet[] | null;
  knownHosts: Record<string, string> | null;
  skippedHosts: number;
  skippedSnippets: number;
}

export function parseIncoming(payload: Record<string, unknown>): Incoming {
  const hs = "hosts" in payload ? validateList(payload.hosts, validateHost) : null;
  const sn = "snippets" in payload ? validateList(payload.snippets, validateSnippet) : null;
  const kh = payload.knownHosts && typeof payload.knownHosts === "object" && !Array.isArray(payload.knownHosts)
    ? Object.fromEntries(Object.entries(payload.knownHosts as Record<string, unknown>).filter(([k, v]) => typeof v === "string" && k.length <= 300)) as Record<string, string>
    : null;
  const th = payload.theme;
  return {
    settings: payload.settings && typeof payload.settings === "object" ? payload.settings : null,
    theme: th === "dark" || th === "light" || th === "system" ? th : null,
    hosts: hs?.ok ?? null, snippets: sn?.ok ?? null, knownHosts: kh,
    skippedHosts: hs?.skipped ?? 0, skippedSnippets: sn?.skipped ?? 0,
  };
}

/* ------------------------------------------------------------------ Birleştirme */
export type ImportMode = "merge" | "replace";

const hostSig = (h: Host) => `${h.name}\u0000${h.host}\u0000${h.user}`.toLowerCase();
const snipSig = (s: Snippet) => `${s.name}\u0000${s.command}`;

/**
 * Mevcut + gelen listeyi birleştirir (`merge`) ya da gelenle değiştirir (`replace`).
 * Eşleşme: aynı `id`, yoksa aynı imza (sunucu: ad+host+kullanıcı). Eşleşen kayıt güncellenir; yeni kayıt eklenir.
 * `idMap`: dosyadaki id → bu makinedeki id (gizli bilgileri doğru kayda yazmak için).
 */
export function mergeList<T extends { id: string }>(
  current: T[], incoming: T[], mode: ImportMode, sig: (x: T) => string,
): { list: T[]; idMap: Record<string, string>; added: number; updated: number } {
  const idMap: Record<string, string> = {};
  if (mode === "replace") {
    const seen = new Set<string>();
    const list = incoming.map((x) => {
      const id = seen.has(x.id) ? uid() : x.id;
      seen.add(id);
      idMap[x.id] = id;
      return { ...x, id };
    });
    return { list, idMap, added: list.length, updated: 0 };
  }
  const list = [...current];
  let added = 0, updated = 0;
  for (const x of incoming) {
    let i = list.findIndex((c) => c.id === x.id);
    if (i < 0) i = list.findIndex((c) => sig(c) === sig(x));
    if (i >= 0) {
      idMap[x.id] = list[i].id;
      list[i] = { ...x, id: list[i].id };
      updated++;
    } else {
      const id = list.some((c) => c.id === x.id) ? uid() : x.id;
      idMap[x.id] = id;
      list.push({ ...x, id });
      added++;
    }
  }
  return { list, idMap, added, updated };
}
export const mergeHosts = (c: Host[], i: Host[], m: ImportMode) => mergeList(c, i, m, hostSig);
export const mergeSnippets = (c: Snippet[], i: Snippet[], m: ImportMode) => mergeList(c, i, m, snipSig);
