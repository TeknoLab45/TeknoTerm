import { useSyncExternalStore } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";

export type ThemeMode = "dark" | "light" | "system";
export type Resolved = "dark" | "light";
const KEY = "teknoterm.theme";
const mq = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

export function getMode(): ThemeMode {
  const v = localStorage.getItem(KEY);
  return v === "light" || v === "dark" || v === "system" ? v : "dark";
}
export const resolve = (m: ThemeMode): Resolved => (m === "system" ? (mq.matches ? "dark" : "light") : m);

function apply() {
  const r = resolve(getMode());
  const el = document.documentElement;
  el.classList.remove("dark", "light");
  el.classList.add(r);
  el.style.colorScheme = r;
  getCurrentWindow().setTheme(r).catch(() => {});
  listeners.forEach((f) => f());
}

export function setMode(m: ThemeMode) {
  localStorage.setItem(KEY, m);
  apply();
}
mq.addEventListener("change", () => { if (getMode() === "system") apply(); });
apply();

const subscribe = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };
/** Çözülmüş tema ("dark" | "light"). */
export const useTheme = (): Resolved => useSyncExternalStore(subscribe, () => resolve(getMode()));
export const useMode = (): ThemeMode => useSyncExternalStore(subscribe, getMode);
