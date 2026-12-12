import { useSyncExternalStore } from "react";
import { resolve, getMode, useTheme, type Resolved } from "./theme";

const KEY = "teknoterm.termTheme";
const listeners = new Set<() => void>();

/** Kullanıcının terminal için seçtiği tema; yoksa uygulama temasını izler. */
function getOverride(): Resolved | null {
  const v = localStorage.getItem(KEY);
  return v === "dark" || v === "light" ? v : null;
}
export const resolveTerm = (): Resolved => getOverride() ?? resolve(getMode());

export function setTermTheme(t: Resolved | null) {
  if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY);
  listeners.forEach((f) => f());
}

const subscribe = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };
/** Terminal alanının çözülmüş teması (uygulama temasından bağımsız seçilebilir). */
export function useTermTheme(): Resolved {
  const app = useTheme(); // uygulama teması değişince (override yokken) yeniden hesapla
  const ov = useSyncExternalStore(subscribe, getOverride);
  return ov ?? app;
}
