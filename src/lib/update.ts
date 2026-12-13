import { useSyncExternalStore } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { updateCheck, type UpdateInfo } from "./api";
import { getSettings } from "./settings";

/** "1.2.3" sürümlerini sayısal karşılaştırır: b, a'dan yeni ise true. */
export function newer(a: string, b: string) {
  const p = (v: string) => v.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const [x, y] = [p(a), p(b)];
  for (let i = 0; i < 3; i++) if ((y[i] ?? 0) !== (x[i] ?? 0)) return (y[i] ?? 0) > (x[i] ?? 0);
  return false;
}

export interface UpdateState {
  /** Yüklü sürüm ("0.6.5"); henüz okunmadıysa boş. */
  current: string;
  /** Son başarılı denetimin sonucu. */
  info: UpdateInfo | null;
  /** Son denetim hatası (yoksa boş). */
  error: string;
  busy: boolean;
}

let state: UpdateState = { current: "", info: null, error: "", busy: false };
const listeners = new Set<() => void>();
const set = (p: Partial<UpdateState>) => { state = { ...state, ...p }; listeners.forEach((f) => f()); };
const subscribe = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };

export const useUpdate = (): UpdateState => useSyncExternalStore(subscribe, () => state);
/** Daha yeni bir sürüm bulunduysa onun bilgisi. */
export const availableUpdate = (s: UpdateState): UpdateInfo | null =>
  s.info && s.current && newer(s.current, s.info.version) ? s.info : null;

/** Yüklü sürümü bir kez okur. */
export async function loadVersion() {
  if (state.current) return;
  try { set({ current: await getVersion() }); } catch { /* sürüm okunamazsa rozet boş kalır */ }
}

let started = false;
/** Açılışta bir kez, sessizce denetler (ayar kapalıysa istek atmaz; hata yutulur). */
export async function checkOnce() {
  if (started) return;
  started = true;
  await loadVersion();
  if (!getSettings().general.checkUpdates) return;
  await recheck(true);
}

/** Denetler. `quiet` ise hata durumda kullanıcıya gösterilecek bir şey kaydedilmez. Denetim başarılıysa true döner. */
export async function recheck(quiet = false): Promise<boolean> {
  if (state.busy) return false;
  set({ busy: true, error: "" });
  try { set({ info: await updateCheck(), busy: false }); return true; }
  catch (e) { set({ info: null, busy: false, error: quiet ? "" : String(e) }); return false; }
}
