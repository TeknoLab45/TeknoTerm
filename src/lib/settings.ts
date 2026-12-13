import { useSyncExternalStore } from "react";
import type { Settings, SettingsSection } from "../types";

/** Tek localStorage anahtarı; tema ayrı (`teknoterm.theme`) kalır, çünkü index.html satır içi betiği onu okur. */
const KEY = "teknoterm.settings";
const VERSION = 1;

export const DEFAULTS: Settings = {
  general: { lang: "tr", startup: "empty", confirmClose: true, checkUpdates: true },
  appearance: { scale: 100, sidebarOpen: true, reduceMotion: false, ambient: true },
  terminal: {
    fontFamily: "JetBrains Mono", fontSize: 13, lineHeight: 1, letterSpacing: 0,
    cursorStyle: "block", cursorBlink: true, scrollback: 5000,
    colorScheme: "auto", copyOnSelect: false, rightClick: "menu", bell: "off", localShell: "auto",
  },
  connection: {
    refreshSec: 3, snippetTimeout: 30,
    newHostUser: "root", newHostPort: 22, newHostGroup: "", confirmMultiline: true,
  },
  files: { showHidden: true, confirmDelete: true },
};

const oneOf = <T,>(...vals: T[]) => (v: unknown): v is T => vals.includes(v as T);
const num = (min: number, max: number) => (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const str = (max: number) => (v: unknown): v is string => typeof v === "string" && v.length <= max;
const bool = (v: unknown): v is boolean => typeof v === "boolean";

/** Her alan için doğrulayıcı; geçersiz değer varsayılana düşer. */
export const RULES: { [S in SettingsSection]: { [K in keyof Settings[S]]: (v: unknown) => boolean } } = {
  general: { lang: oneOf("tr", "en"), startup: oneOf("empty", "dashboard"), confirmClose: bool, checkUpdates: bool },
  appearance: { scale: oneOf(90, 100, 110, 125), sidebarOpen: bool, reduceMotion: bool, ambient: bool },
  terminal: {
    fontFamily: (v) => str(120)(v) && (v as string).trim() !== "", fontSize: num(10, 24), lineHeight: num(1, 1.6), letterSpacing: num(0, 2),
    cursorStyle: oneOf("block", "underline", "bar"), cursorBlink: bool, scrollback: oneOf(1000, 5000, 10000, 50000),
    colorScheme: oneOf("auto", "dracula", "nord", "solarized"), copyOnSelect: bool, rightClick: oneOf("menu", "paste"), bell: oneOf("off", "visual"), localShell: oneOf("auto", "powershell", "pwsh", "cmd"),
  },
  connection: {
    refreshSec: oneOf(1, 2, 3, 4, 5, 10), snippetTimeout: num(1, 3600),
    newHostUser: str(64), newHostPort: (v) => Number.isInteger(v) && num(1, 65535)(v), newHostGroup: str(64), confirmMultiline: bool,
  },
  files: { showHidden: bool, confirmDelete: bool },
};

/** Ham (bozuk olabilir) veriyi güvenli bir Settings'e çevirir: bilinmeyen alanlar atılır, geçersizler varsayılana düşer. */
export function sanitize(raw: unknown): Settings {
  const out = structuredClone(DEFAULTS) as Settings;
  if (!raw || typeof raw !== "object") return out;
  for (const sec of Object.keys(DEFAULTS) as SettingsSection[]) {
    const src = (raw as Record<string, unknown>)[sec];
    if (!src || typeof src !== "object") continue;
    for (const k of Object.keys(DEFAULTS[sec])) {
      const v = (src as Record<string, unknown>)[k];
      if ((RULES[sec] as Record<string, (v: unknown) => boolean>)[k](v)) (out[sec] as Record<string, unknown>)[k] = v;
    }
  }
  return out;
}

/** Eski, dağınık anahtarlardan ilk açılışta bir kez taşınır. */
function migrateLegacy(): Settings {
  const s = structuredClone(DEFAULTS) as Settings;
  try {
    if (localStorage.getItem("teknoterm.sidebar") === "closed") s.appearance.sidebarOpen = false;
    const to = Number(localStorage.getItem("teknoterm.runTimeout"));
    if (RULES.connection.snippetTimeout(to)) s.connection.snippetTimeout = to;
    const iv = Number(localStorage.getItem("teknoterm.dashInterval"));
    if (RULES.connection.refreshSec(iv)) s.connection.refreshSec = iv as Settings["connection"]["refreshSec"];
  } catch { /* localStorage yoksa varsayılan */ }
  return s;
}

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return sanitize(JSON.parse(raw)?.settings ?? JSON.parse(raw));
  } catch { /* bozuk kayıt: aşağıda göç/varsayılan */ }
  const m = migrateLegacy();
  persist(m);
  return m;
}
function persist(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify({ version: VERSION, settings: s })); } catch { /* kota doluysa bellekte kalır */ }
}

let current: Settings = load();
const listeners = new Set<() => void>();
const emit = () => { applyGlobal(current); listeners.forEach((f) => f()); };

export const getSettings = (): Settings => current;

export function setSettings<S extends SettingsSection>(section: S, patch: Partial<Settings[S]>) {
  const next = sanitize({ ...current, [section]: { ...current[section], ...patch } });
  current = next;
  persist(next);
  emit();
}
export function resetSection(section: SettingsSection) {
  current = { ...current, [section]: structuredClone(DEFAULTS[section]) } as Settings;
  persist(current);
  emit();
}
/** Tüm ayarları verilen (doğrulanmış) değerle değiştirir (içe aktarma için). */
export function replaceSettings(raw: unknown) {
  current = sanitize(raw);
  persist(current);
  emit();
}

const subscribe = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };
export const useSettings = (): Settings => useSyncExternalStore(subscribe, getSettings);

/** Belge düzeyinde uygulananlar: animasyon azaltma, arka plan efektleri ve arayüz ölçeği (WebView yakınlaştırması). */
function applyGlobal(s: Settings) {
  document.documentElement.classList.toggle("reduce-motion", s.appearance.reduceMotion);
  document.documentElement.classList.toggle("no-ambient", !s.appearance.ambient);
  document.documentElement.lang = s.general.lang;
  import("@tauri-apps/api/webview")
    .then(({ getCurrentWebview }) => getCurrentWebview().setZoom(s.appearance.scale / 100))
    .catch(() => {});
}
applyGlobal(current);
