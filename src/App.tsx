import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import {
  AlertCircle, CircleCheck, Loader2, AlertTriangle, PanelLeftClose, PanelLeftOpen, ChevronDown, Check, Copy, Download, House, Minus, Monitor, Moon, Pencil, Pin, PinOff, Plug, Plus, RotateCw, Search, Server, Settings as SettingsIcon, Square, SquareStack, Sun, Trash2, X, Zap,
} from "./lib/icons";
import type { Host, Layout, Stats, Store, Tab } from "./types";
import { loadStore, saveStore, secretDelete, secretHas, secretSet, sshWrite, uid } from "./lib/api";
import { bestStatus, statusColor, type SessionStatus } from "./lib/status";
import SessionView from "./components/SessionView";
import { HostForm, type SaveOpts } from "./components/HostForm";
import { Palette, PasswordPrompt, type PaletteItem } from "./components/Modals";
import Dashboard from "./components/Dashboard";
import { setMode, useMode, useTheme } from "./lib/theme";
import TooltipHost from "./components/TooltipHost";
import SnippetsPage from "./components/SnippetsPage";
import SettingsPage, { type Sec } from "./components/settings/SettingsPage";
import { getSettings, setSettings, useSettings } from "./lib/settings";
import { useDialogs } from "./components/Dialogs";
import { useMenu, type MenuItem } from "./components/ContextMenu";
import { tj, useT } from "./lib/i18n";
import { applyDrop, type DropAt } from "./lib/hostOrder";
import { LOCAL_HOST, isLocal, shellLabel } from "./lib/local";
import { availableUpdate, checkOnce, recheck, useUpdate } from "./lib/update";

const win = getCurrentWindow();
const LAYOUT_KEY = "teknoterm.layout";
const SNIPPETS_TAB = "__snippets__";
const SETTINGS_TAB = "__settings__";
const DASH = "__dash__";
/** Tek örnekli özel sayfa sekmeleri (sunucu oturumu olmayanlar). */
const PAGE_IDS = [SNIPPETS_TAB, SETTINGS_TAB];

export default function App() {
  const t = useT();
  const pageLabel = (id: string) => (id === SETTINGS_TAB ? t("page.settings") : t("page.snippets"));
  const { confirm } = useDialogs();
  const openMenu = useMenu();
  const [store, setStore] = useState<Store>({ hosts: [], snippets: [] });
  const [loaded, setLoaded] = useState(false);
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [activeId, setActiveId] = useState<string | null>(() => (getSettings().general.startup === "dashboard" ? DASH : null));
  const settings = useSettings();
  const [sids, setSids] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, SessionStatus>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [reconnect, setReconnect] = useState<Record<string, number>>({});
  const [refresh, setRefresh] = useState<Record<string, number>>({});
  const [stats, setStats] = useState<Record<string, Stats>>({});
  const [layout, setLayoutState] = useState<Layout>(() => (localStorage.getItem(LAYOUT_KEY) as Layout) || "split");
  const theme = useTheme();
  const themeMode = useMode();
  const [search, setSearch] = useState("");
  const [hostForm, setHostForm] = useState<{ host: Host | null } | null>(null);
  const [pwPrompt, setPwPrompt] = useState<Host | null>(null);
  const sidebarOpen = settings.appearance.sidebarOpen;
  const setSidebarOpen = (f: (v: boolean) => boolean) => setSettings("appearance", { sidebarOpen: f(getSettings().appearance.sidebarOpen) });
  const [openPages, setOpenPages] = useState<string[]>([]);
  const snippetsOpen = openPages.includes(SNIPPETS_TAB);
  const settingsOpen = openPages.includes(SETTINGS_TAB);
  const lastSessionId = useRef<string | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const [pinned, setPinned] = useState<string[]>([]);
  const [dragId, setDragId] = useState<string | null>(null);
  const suppressClick = useRef(false);
  const [hostDrag, setHostDrag] = useState<{ kind: "host" | "group"; key: string; w: number; h: number; x: number; y: number } | null>(null);
  /** Sürüklerken canlı sıra önizlemesi; bırakınca kalıcı yazılır, iptalde atılır. */
  const [preview, setPreview] = useState<Host[] | null>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const flipEls = useRef(new Map<string, HTMLElement>());
  const flipTops = useRef(new Map<string, number>());
  const regFlip = (key: string) => (el: HTMLElement | null) => { if (el) flipEls.current.set(key, el); else flipEls.current.delete(key); };
  const listRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<string[]>([]);
  const pinnedRef = useRef<string[]>([]);
  const openPage = (id: string) => { setOpenPages((p) => (p.includes(id) ? p : [...p, id])); setActiveId(id); };
  const openSnippets = () => openPage(SNIPPETS_TAB);
  const [settingsSec, setSettingsSec] = useState<Sec>("general");
  const openSettings = (sec?: Sec) => { if (sec) setSettingsSec(sec); openPage(SETTINGS_TAB); };
  const upd = useUpdate();
  const newUpd = availableUpdate(upd);
  /** Sürüm rozetinde kısa süreli görünen simge: denetim sırasında dönen yükleyici, ardından sonuç. */
  const [badgeIcon, setBadgeIcon] = useState<"" | "check" | "ok" | "err">("");
  useEffect(() => {
    if (badgeIcon === "check" || !badgeIcon) return;
    const id = setTimeout(() => setBadgeIcon(""), 1500);
    return () => clearTimeout(id);
  }, [badgeIcon]);
  /** Sürüm rozetine tıklayınca güncelleme denetlenir; sonuç 1,5 sn rozette görünür (hata ayrıntısı Ayarlar > Güncelleme'de). */
  const checkBadge = async () => {
    if (upd.busy) return;
    setBadgeIcon("check");
    setBadgeIcon((await recheck()) ? "ok" : "err");
  };
  const badgeTip = badgeIcon === "check" ? t("upd.checking")
    : badgeIcon === "ok" ? t("upd.latestShort") : badgeIcon === "err" ? t("upd.error") : t("upd.badgeCheckTip");
  useEffect(() => { checkOnce(); }, []);
  const closePage = (id: string) => {
    setOpenPages((p) => p.filter((x) => x !== id));
    if (activeId === id) setActiveId(tabs.find((t) => t.id === lastSessionId.current)?.id ?? tabs[tabs.length - 1]?.id ?? null);
  };
  const [showPalette, setShowPalette] = useState(false);
  const [picker, setPicker] = useState(false);
  const [pickerQ, setPickerQ] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number>();

  const notify = useCallback((m: string) => {
    setToast(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  const setLayout = (l: Layout) => {
    setLayoutState(l);
    localStorage.setItem(LAYOUT_KEY, l);
  };

  useEffect(() => {
    loadStore().then((s) => { setStore(s); setLoaded(true); }).catch((e) => { notify(String(e)); setLoaded(true); });
  }, [notify]);

  const persist = (s: Store) => {
    setStore(s);
    saveStore(s).catch((e) => notify(String(e)));
  };

  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const inTerm = !!(e.target as HTMLElement | null)?.closest?.(".xterm");
      if ((e.ctrlKey || e.metaKey) && k === "k") { e.preventDefault(); setShowPalette(true); }
      if ((e.ctrlKey || e.metaKey) && e.key === ",") { e.preventDefault(); openPage(SETTINGS_TAB); }
      // Ctrl+B: dosya panelini aç/kapat (terminal odaktayken tmux/readline'a bırakılır)
      if ((e.ctrlKey || e.metaKey) && k === "b" && !inTerm) {
        e.preventDefault();
        setLayout(layoutRef.current === "split" ? "terminal" : "split");
      }
      // Üretimde tarayıcı kısayollarını engelle (olay xterm'e gitmeye devam eder)
      if (import.meta.env.PROD) {
        if (e.key === "F5" || e.key === "F12" || ((e.ctrlKey || e.metaKey) && ["r", "p", "s", "u"].includes(k)) ||
            ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c"].includes(k) && !inTerm)) e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const bump = (id: string) => setRefresh((r) => ({ ...r, [id]: (r[id] ?? 0) + 1 }));

  const activate = (id: string) => {
    setActiveId(id);
    setTabs((x) => x.map((t) => (t.id === id ? { ...t, lastActiveAt: Date.now() } : t)));
    bump(id); // telemetri hemen yenilensin
  };

  const openTab = (host: Host, secret?: string) => {
    const t: Tab = { id: uid(), host, secret, kind: host.id === LOCAL_HOST.id ? "local" : undefined, lastActiveAt: Date.now() };
    setTabs((x) => [...x, t]);
    setActiveId(t.id);
  };

  /** forceNew=false: açık sekme varsa ona geç. */
  const connect = async (host: Host, forceNew = false) => {
    if (!forceNew) {
      const existing = tabs.filter((t) => t.host.id === host.id).sort((a, b) => b.lastActiveAt - a.lastActiveAt)[0];
      if (existing) return activate(existing.id);
    }
    if (host.auth === "password" && !(await secretHas(host.id))) setPwPrompt(host);
    else openTab(host);
  };

  /** Yerel terminal: açık sekme varsa ona geç, yoksa (ya da forceNew) yeni kabuk aç. Parola/anahtar sorulmaz. */
  const connectLocal = (forceNew = false) => {
    const existing = tabs.filter(isLocal).sort((a, b) => b.lastActiveAt - a.lastActiveAt)[0];
    if (existing && !forceNew) activate(existing.id);
    else openTab(LOCAL_HOST);
  };

  const closeTabs = (ids: string[]) => {
    setTabs((x) => {
      const rest = x.filter((t) => !ids.includes(t.id));
      if (activeId && ids.includes(activeId)) setActiveId(rest.length ? rest[rest.length - 1].id : openPages[openPages.length - 1] ?? null);
      return rest;
    });
  };

  const reconnectTab = (id: string) => {
    setSids((s) => { const n = { ...s }; delete n[id]; return n; });
    setReconnect((r) => ({ ...r, [id]: (r[id] ?? 0) + 1 }));
  };

  const saveHost = async (h: Host, o: SaveOpts, connectAfter: boolean) => {
    const prev = store.hosts.find((x) => x.id === h.id);
    persist({ ...store, hosts: prev ? store.hosts.map((x) => (x.id === h.id ? h : x)) : [...store.hosts, h] });
    if (o.deleteSecret) await secretDelete(h.id).catch(() => {});
    if (o.secret && o.remember) await secretSet(h.id, o.secret).catch((e) => notify(String(e)));
    if (prev) {
      // Açık sekmeler eski kaydı tutmasın: yeni kayda geç, bağlantı alanı değiştiyse bağlı olmayanı yeniden bağla.
      const authChanged = prev.auth !== h.auth || prev.user !== h.user || (prev.keyPath ?? "") !== (h.keyPath ?? "") || !!o.secret || o.deleteSecret;
      const connChanged = authChanged || prev.host !== h.host || prev.port !== h.port;
      const mine = tabs.filter((x) => x.host.id === h.id);
      if (mine.length) {
        setTabs((x) => x.map((tb) => (tb.host.id === h.id ? { ...tb, host: h, secret: authChanged ? (o.secret && !o.remember ? o.secret : undefined) : tb.secret } : tb)));
        if (connChanged) {
          const live = mine.some((tb) => { const s = statuses[tb.id] ?? "connecting"; return s === "online" || s === "connecting"; });
          mine.forEach((tb) => { const s = statuses[tb.id]; if (s === "error" || s === "closed") reconnectTab(tb.id); });
          if (live) notify(t("host.editLiveNote"));
        }
      }
    }
    setHostForm(null);
    if (!connectAfter) return;
    if (o.secret && !o.remember) openTab(h, o.secret);
    else await connect(h);
  };

  const deleteHost = async (h: Host) => {
    const ok = await confirm({
      title: t("host.deleteTitle"),
      message: tj("host.deleteMsg", { name: <b className="text-slate-100">{h.name}</b> }),
      danger: true,
    });
    if (!ok) return;
    closeTabs(tabs.filter((t) => t.host.id === h.id).map((t) => t.id));
    persist({ ...store, hosts: store.hosts.filter((x) => x.id !== h.id) });
    secretDelete(h.id).catch(() => {});
  };

  const active = tabs.find((t) => t.id === activeId) ?? null;
  if (active) lastSessionId.current = active.id;
  const target = active ?? tabs.find((t) => t.id === lastSessionId.current) ?? null;
  const targetSid = target ? sids[target.id] : undefined;
  const canRun = !!targetSid && statuses[target!.id] === "online" && !isLocal(target!);

  const runSnippet = async (command: string) => {
    if (!targetSid) return;
    const lines = command.replace(/\r\n/g, "\n").replace(/\n+$/, "").split("\n");
    if (lines.length > 1 && settings.connection.confirmMultiline) {
      const ok = await confirm({
        title: t("snip.confirmMulti", { n: lines.length }),
        message: <pre className="font-mono text-[11px] bg-obsidian-900 border border-obsidian-700 rounded p-2 max-h-48 overflow-auto whitespace-pre-wrap">{command}</pre>,
        confirmLabel: t("common.run"),
      });
      if (!ok) return;
    }
    sshWrite(targetSid, lines.join("\r") + "\r");
  };

  const hostTabs = (h: Host) => tabs.filter((t) => t.host.id === h.id);
  const hostStatus = (h: Host) => bestStatus(hostTabs(h).map((t) => statuses[t.id] ?? "connecting"));
  const hostStats = (h: Host): Stats | null => {
    const t = hostTabs(h).filter((x) => statuses[x.id] === "online" && stats[x.id]).sort((a, b) => b.lastActiveAt - a.lastActiveAt)[0];
    return t ? stats[t.id] : null;
  };

  const groupHosts = (q: string, src: Host[] = store.hosts) => {
    const map = new Map<string, Host[]>();
    src
      .filter((h) => !q || `${h.name} ${h.host} ${h.group}`.toLowerCase().includes(q.toLowerCase()))
      .forEach((h) => map.set(h.group, [...(map.get(h.group) ?? []), h]));
    return [...map.entries()];
  };
  const shownHosts = preview ?? store.hosts;
  const groups = useMemo(() => groupHosts(search, shownHosts), [shownHosts, search]); // eslint-disable-line react-hooks/exhaustive-deps

  const hostMenu = (h: Host): MenuItem[] => {
    const has = hostTabs(h).length > 0;
    return [
      { label: has ? t("menu.switchTab") : t("common.connect"), icon: <Plug size={13} />, onClick: () => connect(h) },
      { label: t("menu.newTab"), icon: <SquareStack size={13} />, onClick: () => connect(h, true) },
      { label: t("menu.reconnect"), icon: <RotateCw size={13} />, disabled: !has, onClick: () => { const t = hostTabs(h).sort((a, b) => b.lastActiveAt - a.lastActiveAt)[0]; if (t) { activate(t.id); reconnectTab(t.id); } } },
      "sep",
      { label: t("common.edit"), icon: <Pencil size={13} />, onClick: () => setHostForm({ host: h }) },
      { label: t("menu.copyUserHost"), icon: <Copy size={13} />, onClick: () => writeText(`${h.user}@${h.host}`).then(() => notify(t("common.copied"))).catch(() => {}) },
      "sep",
      { label: t("common.delete"), icon: <Trash2 size={13} />, danger: true, onClick: () => deleteHost(h) },
    ];
  };

  const localTabs = tabs.filter(isLocal);
  const localStatus = bestStatus(localTabs.map((x) => statuses[x.id] ?? "connecting"));
  const localMenu = (): MenuItem[] => {
    const has = localTabs.length > 0;
    return [
      { label: has ? t("menu.switchTab") : t("common.connect"), icon: <Plug size={13} />, onClick: () => connectLocal() },
      { label: t("menu.newTab"), icon: <SquareStack size={13} />, onClick: () => connectLocal(true) },
    ];
  };

  const allIds = [...tabs.map((t) => t.id), ...openPages];
  const baseOrder = [...order.filter((i) => allIds.includes(i)), ...allIds.filter((i) => !order.includes(i))];
  const strip = [...baseOrder.filter((i) => pinned.includes(i)), ...baseOrder.filter((i) => !pinned.includes(i))];
  stripRef.current = strip;
  pinnedRef.current = pinned;
  const togglePin = (id: string) => setPinned((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  /** Sabitli sekmeler toplu kapatmadan korunur. */
  const closeMany = (ids: string[]) => {
    ids = ids.filter((i) => !pinned.includes(i));
    const closedPages = ids.filter((i) => PAGE_IDS.includes(i));
    const hostIds = ids.filter((i) => !PAGE_IDS.includes(i));
    const pagesLeft = openPages.filter((p) => !closedPages.includes(p));
    setOpenPages(pagesLeft);
    const rest = tabs.filter((t) => !hostIds.includes(t.id));
    setTabs(rest);
    if (activeId && ids.includes(activeId)) setActiveId(rest.length ? rest[rest.length - 1].id : pagesLeft[pagesLeft.length - 1] ?? null);
  };

  const startDrag = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    const x0 = e.clientX;
    let started = false;
    const move = (ev: PointerEvent) => {
      if (!started && Math.abs(ev.clientX - x0) > 5) { started = true; setDragId(id); document.body.style.cursor = "grabbing"; }
      if (!started) return;
      const over = document.elementsFromPoint(ev.clientX, ev.clientY).find((n) => n instanceof HTMLElement && n.dataset.tabid) as HTMLElement | undefined;
      const oid = over?.dataset.tabid;
      if (!oid || oid === id) return;
      const pin = pinnedRef.current;
      if (pin.includes(oid) !== pin.includes(id)) return; // sabitli/sabitsiz grup sınırı aşılmaz
      const arr = stripRef.current.slice();
      const from = arr.indexOf(id), to = arr.indexOf(oid);
      if (from < 0 || to < 0) return;
      arr.splice(from, 1);
      arr.splice(to, 0, id);
      stripRef.current = arr;
      setOrder(arr);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.style.cursor = "";
      if (started) { suppressClick.current = true; setTimeout(() => { suppressClick.current = false; }, 0); setDragId(null); }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  /** Kenar çubuğunda sunucu/grup sürükleme (pointer tabanlı; HTML5 DnD Tauri dosya bırakmayla çakışır). */
  const startHostDrag = (e: React.PointerEvent, kind: "host" | "group", key: string) => {
    if (e.button !== 0 || search.trim() || (e.target as HTMLElement).closest("button")) return;
    const x0 = e.clientX, y0 = e.clientY;
    const box = (e.currentTarget as HTMLElement).closest(kind === "group" ? "[data-gwrap]" : "[data-hid]")!.getBoundingClientRect();
    const offX = x0 - box.left, offY = y0 - box.top;
    const hs = store.hosts;
    let started = false;
    let sig = "";
    let cur: Host[] | null = null;
    const finish = (commit: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", onKey, true);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      if (!started) return;
      suppressClick.current = true; setTimeout(() => { suppressClick.current = false; }, 0);
      setHostDrag(null); setPreview(null);
      if (commit && cur && cur !== hs) persist({ ...store, hosts: cur });
    };
    const move = (ev: PointerEvent) => {
      if (!started && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 5) {
        started = true;
        setHostDrag({ kind, key, w: box.width, h: box.height, x: ev.clientX - offX, y: ev.clientY - offY });
        document.body.style.cursor = "grabbing"; document.body.style.userSelect = "none";
      }
      if (!started) return;
      if (ghostRef.current) ghostRef.current.style.transform = `translate(${ev.clientX - offX}px, ${ev.clientY - offY}px)`;
      const list = listRef.current;
      if (list) {
        const r = list.getBoundingClientRect();
        if (ev.clientY < r.top + 24) list.scrollBy(0, -12);
        else if (ev.clientY > r.bottom - 24) list.scrollBy(0, 12);
      }
      const els = document.elementsFromPoint(ev.clientX, ev.clientY) as HTMLElement[];
      let next: DropAt | null = null;
      if (kind === "group") {
        const w = els.find((n) => n.dataset?.gwrap !== undefined);
        if (w && w.dataset.gwrap !== key) { const r = w.getBoundingClientRect(); next = { g: w.dataset.gwrap!, hid: null, after: ev.clientY > r.top + r.height / 2 }; }
      } else {
        const row = els.find((n) => n.dataset?.hid);
        const head = els.find((n) => n.dataset?.gid !== undefined);
        if (row) {
          if (row.dataset.hid !== key) { const r = row.getBoundingClientRect(); next = { g: row.dataset.hg ?? "", hid: row.dataset.hid!, after: ev.clientY > r.top + r.height / 2 }; }
        } else if (head) next = { g: head.dataset.gid!, hid: null, after: false };
      }
      if (!next) return; // yer tutucunun üstünde ya da boşlukta: mevcut önizleme korunur
      const s = `${next.g}|${next.hid}|${next.after}`;
      if (s === sig) return; // aynı hedefte yeniden hesap yok (titreme olmasın)
      sig = s;
      const out = applyDrop(hs, kind, key, next);
      cur = out;
      setPreview(out !== hs ? out : null);
    };
    const up = (ev: PointerEvent) => {
      const r = listRef.current?.getBoundingClientRect();
      finish(!!r && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom);
    };
    const cancel = () => finish(false);
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") { ev.stopPropagation(); finish(false); } };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", onKey, true);
  };

  /** FLIP: yer değiştiren satır/gruplar eski konumdan yeni konuma kayar (sürüklenen öğe hariç). */
  useLayoutEffect(() => {
    const tops = flipTops.current;
    const next = new Map<string, number>();
    flipEls.current.forEach((el, k) => {
      const top = el.offsetTop;
      next.set(k, top);
      const old = tops.get(k);
      const skip = hostDrag && (k === `${hostDrag.kind === "host" ? "h" : "g"}:${hostDrag.key}` || (hostDrag.kind === "group" && el.dataset.hg === hostDrag.key));
      if (old === undefined || old === top || skip) return;
      el.style.transition = "none";
      el.style.transform = `translateY(${old - top}px)`;
      void el.offsetHeight;
      requestAnimationFrame(() => { el.style.transition = "transform 150ms ease-out"; el.style.transform = ""; });
    });
    flipTops.current = next;
  }, [groups, hostDrag]);

  const pageMenu = (id: string): MenuItem[] => [
    { label: pinned.includes(id) ? t("menu.unpin") : t("menu.pin"), icon: pinned.includes(id) ? <PinOff size={13} /> : <Pin size={13} />, onClick: () => togglePin(id) },
    "sep",
    { label: t("common.close"), icon: <X size={13} />, disabled: pinned.includes(id), onClick: () => closePage(id) },
  ];

  const tabMenu = (tab: Tab): MenuItem[] => [
    { label: pinned.includes(tab.id) ? t("menu.unpin") : t("menu.pin"), icon: pinned.includes(tab.id) ? <PinOff size={13} /> : <Pin size={13} />, onClick: () => togglePin(tab.id) },
    "sep",
    { label: t("menu.reconnect"), icon: <RotateCw size={13} />, onClick: () => { activate(tab.id); reconnectTab(tab.id); } },
    { label: t("menu.duplicate"), icon: <SquareStack size={13} />, onClick: () => openTab(tab.host, tab.secret) },
    "sep",
    { label: t("common.close"), icon: <X size={13} />, disabled: pinned.includes(tab.id), onClick: () => closeTabs([tab.id]) },
    { label: t("menu.closeOthers"), icon: <X size={13} />, disabled: strip.length < 2, onClick: () => { closeMany(strip.filter((i) => i !== tab.id)); setActiveId(tab.id); } },
    { label: t("menu.closeRight"), icon: <X size={13} />, disabled: strip.indexOf(tab.id) === strip.length - 1, onClick: () => closeMany(strip.slice(strip.indexOf(tab.id) + 1)) },
    { label: t("menu.closeAll"), icon: <X size={13} />, danger: true, onClick: () => closeMany(strip) },
  ];

  const themeMenu = (): MenuItem[] =>
    ([["dark", t("theme.dark"), <Moon size={13} />], ["light", t("theme.light"), <Sun size={13} />], ["system", t("theme.system"), <Monitor size={13} />]] as const).map(([m, label, icon]) => ({
      label: `${themeMode === m ? "✓ " : ""}${label}`, icon, onClick: () => setMode(m),
    }));

  const closeWindow = async () => {
    // statuses kapanan sekmelerin eski durumunu da tutar; yalnız açık sekmeler sayılır.
    const online = tabs.filter((x) => statuses[x.id] === "online").length;
    if (settings.general.confirmClose && online > 0) {
      const ok = await confirm({ title: t("app.closeTitle"), message: t("app.closeMsg", { n: online }), danger: true, confirmLabel: t("common.close") });
      if (!ok) return;
    }
    win.close();
  };

  const paletteItems: PaletteItem[] = [
    { label: t("local.name"), hint: t("local.sub", { shell: shellLabel(settings.terminal.localShell) }), run: () => connectLocal(true) },
    ...store.hosts.map((h) => ({ label: t("pal.connect", { name: h.name }), hint: `${h.user}@${h.host}`, run: () => connect(h) })),
    ...(canRun ? store.snippets.map((s) => ({ label: t("pal.snippet", { name: s.name }), hint: s.command.split("\n")[0], run: () => runSnippet(s.command) })) : []),
    { label: t("pal.layoutSplit"), hint: "", run: () => setLayout("split") },
    { label: t("pal.layoutTerm"), hint: "", run: () => setLayout("terminal") },
    { label: t("pal.layoutFiles"), hint: "", run: () => setLayout("files") },
    { label: t("pal.themeDark"), hint: "", run: () => setMode("dark") },
    { label: t("pal.themeLight"), hint: "", run: () => setMode("light") },
    { label: t("pal.themeSystem"), hint: "", run: () => setMode("system") },
    { label: t("pal.newHost"), hint: "", run: () => setHostForm({ host: null }) },
    { label: t("pal.manageSnippets"), hint: "", run: openSnippets },
    { label: t("page.settings"), hint: "Ctrl+,", run: () => openSettings() },
  ];

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-obsidian-950 text-slate-200 font-sans antialiased">
      <header data-tauri-drag-region className="relative h-10 bg-obsidian-900/95 amb-bar border-b border-obsidian-700/80 flex items-center justify-between pl-3 shrink-0">
        <div data-tauri-drag-region className="flex items-center gap-3">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-amberwarm-500 to-amberwarm-600 flex items-center justify-center text-[#090A0D] font-bold text-xs">&gt;_</div>
          <span data-tauri-drag-region className="font-semibold text-[13px] text-slate-100">TeknoTerm</span>
          {upd.current && <button onClick={checkBadge} disabled={upd.busy} title={badgeTip}
            className="h-5 min-w-[3rem] inline-flex items-center justify-center gap-1 text-[10px] font-mono px-1.5 rounded bg-obsidian-800 text-accent border border-obsidian-700 hover:bg-obsidian-850 disabled:cursor-default" aria-busy={badgeIcon === "check"}>
            {badgeIcon === "check" ? <Loader2 size={11} className="animate-spin motion-reduce:animate-none" /> : badgeIcon === "ok" ? <CircleCheck size={11} className="text-emerald-400" /> : badgeIcon === "err" ? <AlertCircle size={11} className="text-red-400" /> : null}
            {badgeIcon === "check" ? "" : `v${upd.current}`}
          </button>}
          {newUpd && (
            <button onClick={() => openSettings("update")} title={t("upd.badgeTip", { v: newUpd.version })}
              className="flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amberwarm-500/15 text-accent border border-amberwarm-500/60 hover:bg-amberwarm-500/25">
              <Download size={10} />v{newUpd.version}
            </button>
          )}
          <button onClick={() => setSidebarOpen((v) => !v)} title={sidebarOpen ? t("top.hideList") : t("top.showList")}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:bg-obsidian-800 hover:text-slate-200">
            {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
          </button>
        </div>
        <button onClick={() => setShowPalette(true)} className="hidden sm:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-7 w-[28rem] max-w-[40vw] items-center gap-2.5 px-3 rounded-md bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-700/90 text-xs text-slate-400">
          <Search size={13} className="shrink-0" />
          <span className="truncate flex-1 text-left">{t("top.palette")}</span>
          <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-obsidian-900 border border-obsidian-700">Ctrl+K</kbd>
        </button>
        <div className="flex items-center h-10">
          <button onClick={() => setActiveId(DASH)} className={`btn-s mr-2 !h-7 !w-7 !p-0 justify-center flex items-center ${activeId === DASH ? "!border-amberwarm-500/50 !text-accent" : ""}`} title="Dashboard"><House size={13} /></button>
          <button onClick={() => setMode(theme === "dark" ? "light" : "dark")} onContextMenu={(e) => openMenu(e, themeMenu())} className="btn-s mr-2 !h-7 !w-7 !p-0 justify-center flex items-center" title={theme === "dark" ? t("top.toLight") : t("top.toDark")}>
            {theme === "dark" ? <Sun size={13} /> : <Moon size={13} />}
          </button>
          <button onClick={() => openSettings()} className={`btn-s mr-2 !h-7 !w-7 !p-0 justify-center flex items-center ${activeId === SETTINGS_TAB ? "!border-amberwarm-500/50 !text-accent" : ""}`} title={t("top.settingsTip")}><SettingsIcon size={13} /></button>
          <button onClick={openSnippets} className="btn-s mr-2 !h-7 !px-2.5 flex items-center gap-1"><Zap size={12} className="text-accent" /> {t("page.snippets")}</button>
          <button onClick={() => win.minimize()} className="w-11 h-10 flex items-center justify-center text-slate-400 hover:bg-obsidian-800" title={t("top.minimize")}><Minus size={14} /></button>
          <button onClick={() => win.toggleMaximize()} className="w-11 h-10 flex items-center justify-center text-slate-400 hover:bg-obsidian-800" title={t("top.maximize")}><Square size={11} /></button>
          <button onClick={closeWindow} className="w-11 h-10 flex items-center justify-center text-slate-400 hover:bg-rose-600 hover:text-white" title={t("common.close")}><X size={14} /></button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <aside aria-hidden={!sidebarOpen} {...(!sidebarOpen ? { inert: "" } : {})}
          className={`${sidebarOpen ? "w-72 border-r" : "w-0 border-r-0"} transition-[width] duration-200 ease-out overflow-hidden bg-obsidian-850 amb-side border-obsidian-700/80 shrink-0`}>
          <div className="w-72 h-full flex flex-col">
          <div className="p-3 border-b border-obsidian-700/70">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("side.search")} className="inp !pl-8" />
            </div>
          </div>
          <div className="px-2.5 pt-2 pb-2 border-b border-obsidian-700/70">
            <div
              onClick={() => connectLocal()}
              onContextMenu={(e) => openMenu(e, localMenu())}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer border ${active && isLocal(active) ? "bg-obsidian-800 border-amberwarm-500/60" : "border-transparent hover:bg-obsidian-800"}`}
            >
              <Monitor size={14} className={active && isLocal(active) ? "text-accent" : "text-slate-500"} />
              <div className="flex-1 min-w-0">
                <div className={`text-xs truncate ${active && isLocal(active) ? "text-accent font-semibold" : "text-slate-200"}`}>{t("local.name")}</div>
                <div className="text-[10px] font-mono text-slate-500 truncate">{t("local.sub", { shell: shellLabel(settings.terminal.localShell) })}</div>
              </div>
              <span className={`w-2 h-2 rounded-full shrink-0 ${statusColor(localStatus)}`} />
            </div>
          </div>
          <div ref={listRef} className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4 relative">
            {loaded && store.hosts.length === 0 && <p className="text-xs text-slate-500 p-2">{t("side.empty")}</p>}
            {groups.map(([g, hs]) => (
              <div key={g} data-gwrap={g} ref={regFlip("g:" + g)}
                className={`rounded-lg border border-dashed ${hostDrag?.kind === "group" && hostDrag.key === g ? "border-amberwarm-500/60 bg-obsidian-800/40 [&>*]:invisible" : "border-transparent"}`}>
                <div data-gid={g} onPointerDown={(e) => startHostDrag(e, "group", g)}
                  className={`flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider px-1 mb-1 rounded select-none text-slate-500`}>
                  <span>{g}</span><span className="font-mono">{hs.length}</span>
                </div>
                {hs.map((h) => {
                  const st = hostStats(h);
                  const isSel = active?.host.id === h.id;
                  return (
                    <div
                      key={h.id}
                      data-hid={h.id} data-hg={h.group} ref={regFlip("h:" + h.id)}
                      onPointerDown={(e) => startHostDrag(e, "host", h.id)}
                      onClick={() => { if (!suppressClick.current) connect(h); }}
                      onContextMenu={(e) => openMenu(e, hostMenu(h))}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer border ${isSel ? "bg-obsidian-800 border-amberwarm-500/60" : "border-transparent hover:bg-obsidian-800"} ${hostDrag?.kind === "host" && hostDrag.key === h.id ? "!border-dashed !border-amberwarm-500/60 !bg-obsidian-800/40 [&>*]:invisible" : ""}`}
                    >
                      <Server size={14} className={isSel ? "text-accent" : "text-slate-500"} />
                      <div className="flex-1 min-w-0">
                        <div className={`text-xs truncate ${isSel ? "text-accent font-semibold" : "text-slate-200"}`}>{h.name}</div>
                        <div className="text-[10px] font-mono text-slate-500 truncate">{h.user}@{h.host}:{h.port}</div>
                      </div>
                      {st && (
                        <div className="text-[10px] font-mono text-slate-500 text-right leading-tight">
                          <div>{st.ping}ms</div>
                          {st.cpu !== null && <div>%{st.cpu}</div>}
                        </div>
                      )}
                      <span className={`w-2 h-2 rounded-full shrink-0 ${statusColor(hostStatus(h))}`} />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="p-3 bg-obsidian-900/70 border-t border-obsidian-700/80">
            <button onClick={() => setHostForm({ host: null })} className="w-full py-2 rounded-lg bg-gradient-to-r from-amberwarm-500 to-amberwarm-600 hover:from-amberwarm-400 hover:to-amberwarm-500 text-[#090A0D] font-semibold text-xs flex items-center justify-center gap-1.5">
              <Plus size={14} /> {t("side.add")}
            </button>
          </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col bg-obsidian-900 amb-surface overflow-hidden min-w-0">
          <div className="h-10 bg-obsidian-850/90 border-b border-obsidian-700/80 flex items-center px-2 gap-1 shrink-0 relative">
            <div className="flex items-center gap-1 overflow-x-auto min-w-0">
              {strip.map((id) => {
                const isSn = PAGE_IDS.includes(id);
                const tb = isSn ? null : tabs.find((x) => x.id === id);
                if (!isSn && !tb) return null;
                const pin = pinned.includes(id);
                const close = () => (isSn ? closePage(id) : closeTabs([id]));
                return (
                  <div key={id} data-tabid={id} onPointerDown={(e) => startDrag(e, id)}
                    onClick={() => { if (!suppressClick.current) (isSn ? setActiveId(id) : activate(id)); }}
                    onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }}
                    onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); if (!pin) close(); } }}
                    onContextMenu={(e) => openMenu(e, isSn ? pageMenu(id) : tabMenu(tb!))}
                    className={`flex items-center gap-2 pl-3 ${pin ? "pr-2" : "pr-1.5"} h-7 rounded-md text-xs cursor-pointer border shrink-0 select-none ${dragId === id ? "opacity-60 ring-1 ring-amberwarm-500/60" : ""} ${id === activeId ? "bg-obsidian-700 border-obsidian-600 text-slate-100" : "border-transparent text-slate-400 hover:bg-obsidian-800"}`}>
                    {isSn ? (id === SETTINGS_TAB ? <SettingsIcon size={12} className="text-accent" /> : <Zap size={12} className="text-accent" />) : <span className="flex items-center gap-1">{isLocal(tb!) && <Monitor size={11} className="text-slate-400" />}<span className={`w-1.5 h-1.5 rounded-full ${statusColor(statuses[id] ?? "connecting")}`} /></span>}
                    <span className="whitespace-nowrap">{isSn ? pageLabel(id) : isLocal(tb!) ? t("local.name") : tb!.host.name}</span>
                    {pin ? (
                      <button onClick={(e) => { e.stopPropagation(); togglePin(id); }} title={t("menu.unpin")} className="text-accent hover:text-accent-strong flex items-center"><Pin size={11} /></button>
                    ) : (
                      <button onClick={(e) => { e.stopPropagation(); close(); }} className="w-5 h-5 rounded hover:bg-obsidian-600 text-slate-500 flex items-center justify-center"><X size={12} /></button>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="relative shrink-0">
            <button onClick={() => { setPicker((v) => !v); setPickerQ(""); }} className="h-7 px-1.5 rounded-md hover:bg-obsidian-800 text-slate-400 shrink-0 flex items-center gap-0.5" title={t("tabs.newSession")}>
              <Plus size={14} /><ChevronDown size={11} />
            </button>
            {picker && (
              <>
                <div className="fixed inset-0 z-40" onMouseDown={() => setPicker(false)} />
                <div className="absolute top-8 left-0 z-50 w-72 bg-obsidian-800 border border-obsidian-600 rounded-lg shadow-pop animate-panel">
                  <div className="p-2 border-b border-obsidian-700">
                    <input autoFocus value={pickerQ} onChange={(e) => setPickerQ(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setPicker(false)} placeholder={t("tabs.searchHost")} className="inp !py-1.5" />
                  </div>
                  <div className="max-h-72 overflow-y-auto p-1">
                    <button onClick={() => { setPicker(false); connectLocal(true); }} className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-obsidian-700 text-left">
                      <Monitor size={13} className="text-slate-400" />
                      <span className="text-xs text-slate-200 flex-1 truncate">{t("local.name")}</span>
                      <span className="text-[10px] font-mono text-slate-500">{shellLabel(settings.terminal.localShell)}</span>
                    </button>
                    {groupHosts(pickerQ).map(([g, hs]) => (
                      <div key={g}>
                        <div className="px-2 pt-1.5 pb-0.5 text-[10px] uppercase tracking-wider text-slate-500">{g}</div>
                        {hs.map((h) => (
                          <button key={h.id} disabled={tabs.some((t) => t.host.id === h.id)} onClick={() => { setPicker(false); connect(h, true); }} className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-obsidian-700 text-left disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent" title={tabs.some((t) => t.host.id === h.id) ? t("tabs.alreadyOpen") : undefined}>
                            <span className={`w-2 h-2 rounded-full ${statusColor(hostStatus(h))}`} />
                            <span className="text-xs text-slate-200 flex-1 truncate">{h.name}</span>
                            <span className="text-[10px] font-mono text-slate-500">{h.user}@{h.host}</span>
                          </button>
                        ))}
                      </div>
                    ))}
                    {store.hosts.length === 0 && <p className="p-3 text-xs text-slate-500">{t("tabs.noHosts")}</p>}
                  </div>
                  <button onClick={() => { setPicker(false); setHostForm({ host: null }); }} className="w-full flex items-center gap-2 px-3 py-2 border-t border-obsidian-700 text-xs text-accent hover:bg-obsidian-700 rounded-b-lg">
                    <Plus size={13} /> {t("pal.newHost")}
                  </button>
                </div>
              </>
            )}
            </div>
          </div>

          {tabs.length === 0 && openPages.length === 0 && activeId !== DASH && (
            <div className="flex-1 min-h-0 relative overflow-hidden amb-canvas flex items-center justify-center p-6">
              <div className="absolute inset-0 amb-dots pointer-events-none" />
              <div className="absolute inset-0 amb-grid pointer-events-none" />
              <div className="amb-orb pointer-events-none" />
              <div className="relative flex flex-col items-center gap-4 text-center">
                <div className="w-16 h-16 rounded-2xl bg-obsidian-850/70 border border-obsidian-700 shadow-pop flex items-center justify-center font-mono font-bold text-xl text-accent">&gt;_</div>
                <p className="text-sm text-slate-400">
                  {t("main.hint").split("Ctrl+K").map((part, i) => (
                    <Fragment key={i}>
                      {i > 0 && <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-obsidian-850 border border-obsidian-700 text-slate-300">Ctrl+K</kbd>}
                      {part}
                    </Fragment>
                  ))}
                </p>
                <div className="flex items-center gap-2">
                  <button onClick={() => setShowPalette(true)} className="btn-s !rounded-full !px-3 !py-1 flex items-center gap-1.5"><Search size={12} className="text-accent" /> {t("main.chipPalette")}</button>
                  <button onClick={() => setHostForm({ host: null })} className="btn-s !rounded-full !px-3 !py-1 flex items-center gap-1.5"><Plus size={12} className="text-accent" /> {t("main.chipAddHost")}</button>
                </div>
              </div>
            </div>
          )}
          {activeId === DASH && <Dashboard hosts={store.hosts} />}
          {snippetsOpen && (
            <div className={activeId === SNIPPETS_TAB ? "flex-1 flex min-h-0" : "hidden"}>
              <SnippetsPage snippets={store.snippets} hosts={store.hosts} active={activeId === SNIPPETS_TAB}
                onChange={(sn) => persist({ ...store, snippets: sn })} />
            </div>
          )}
          {settingsOpen && (
            <div className={activeId === SETTINGS_TAB ? "flex-1 flex min-h-0" : "hidden"}>
              <SettingsPage store={store} onStore={persist} notify={notify} sec={settingsSec} onSec={setSettingsSec} />
            </div>
          )}
          {tabs.map((t) => (
            <SessionView
              key={t.id}
              tab={t}
              active={t.id === activeId}
              layout={layout}
              onLayout={setLayout}
              sid={sids[t.id] ?? null}
              status={statuses[t.id] ?? "connecting"}
              errorMsg={errors[t.id] ?? null}
              reconnectKey={reconnect[t.id] ?? 0}
              refreshKey={refresh[t.id] ?? 0}
              snippets={store.snippets}
              stats={stats[t.id] ?? null}
              onStats={(s) => setStats((x) => ({ ...x, [t.id]: s }))}
              onRunSnippet={runSnippet}
              onSid={(sid) => setSids((s) => ({ ...s, [t.id]: sid }))}
              onStatus={(st, msg) => {
                setStatuses((s) => ({ ...s, [t.id]: st }));
                setErrors((e) => ({ ...e, [t.id]: st === "error" ? msg ?? null : null }));
              }}
              onReconnect={() => reconnectTab(t.id)}
              notify={notify}
            />
          ))}
        </main>
      </div>

      {hostForm && <HostForm initial={hostForm.host} groups={[...new Set(store.hosts.map((h) => h.group))]} onSave={saveHost} onClose={() => setHostForm(null)} />}
      {pwPrompt && (
        <PasswordPrompt host={pwPrompt} onClose={() => setPwPrompt(null)}
          onSubmit={async (pw, remember) => {
            if (remember) await secretSet(pwPrompt.id, pw).catch((e) => notify(String(e)));
            openTab(pwPrompt, pw);
            setPwPrompt(null);
          }} />
      )}
      {showPalette && <Palette items={paletteItems} onClose={() => setShowPalette(false)} />}
      {toast && (() => {
        const bad = /hata|başarısız|bulunamad|error|failed|zaman aşımı|açılamad|timed out/i.test(toast);
        return (
          <div key={toast} className="fixed bottom-5 right-5 z-[80] max-w-md flex items-center gap-3 pl-3 pr-4 py-2.5 rounded-xl bg-obsidian-850 border border-obsidian-600 shadow-pop text-xs text-slate-100 animate-panel">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${bad ? "bg-danger/15 text-danger" : "bg-success/15 text-success"}`}>
              {bad ? <AlertTriangle size={14} stroke={2.4} /> : <Check size={14} stroke={2.8} />}
            </span>
            <span className="leading-snug">{toast}</span>
          </div>
        );
      })()}
      {hostDrag && (() => {
        const hh = hostDrag.kind === "host" ? store.hosts.find((x) => x.id === hostDrag.key) : null;
        const gn = hostDrag.kind === "group" ? hostDrag.key : "";
        return (
          <div ref={ghostRef} style={{ position: "fixed", left: 0, top: 0, width: hostDrag.w, transform: `translate(${hostDrag.x}px, ${hostDrag.y}px)` }}
            className="z-[90] pointer-events-none opacity-80 rounded-lg border border-amberwarm-500 bg-obsidian-800 shadow-pop">
            {hh ? (
              <div className="flex items-center gap-2 px-2 py-1.5">
                <Server size={14} className="text-accent" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs truncate text-accent font-semibold">{hh.name}</div>
                  <div className="text-[10px] font-mono text-slate-500 truncate">{hh.user}@{hh.host}:{hh.port}</div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider px-2 py-1.5 text-accent">
                <span>{gn}</span><span className="font-mono">{store.hosts.filter((x) => x.group === gn).length}</span>
              </div>
            )}
          </div>
        );
      })()}
      <TooltipHost />
    </div>
  );
}
