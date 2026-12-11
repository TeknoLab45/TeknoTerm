import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Host, Store, Tab } from "./types";
import { loadStore, saveStore, secretDelete, secretHas, secretSet, sshWrite, uid } from "./lib/api";
import SessionView from "./components/SessionView";
import type { SessionStatus } from "./components/TerminalView";
import { HostForm, Palette, PasswordPrompt, SnippetsModal, type PaletteItem } from "./components/Modals";

const win = getCurrentWindow();

export default function App() {
  const [store, setStore] = useState<Store>({ hosts: [], snippets: [] });
  const [loaded, setLoaded] = useState(false);
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sids, setSids] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, SessionStatus>>({});
  const [reconnect, setReconnect] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [hostForm, setHostForm] = useState<{ host: Host | null } | null>(null);
  const [pwPrompt, setPwPrompt] = useState<Host | null>(null);
  const [showSnippets, setShowSnippets] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number>();

  const notify = useCallback((m: string) => {
    setToast(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    loadStore().then((s) => { setStore(s); setLoaded(true); }).catch((e) => { notify(String(e)); setLoaded(true); });
  }, [notify]);

  const persist = (s: Store) => {
    setStore(s);
    saveStore(s).catch((e) => notify(String(e)));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setShowPalette(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openTab = (host: Host, secret?: string) => {
    const t: Tab = { id: uid(), host, secret };
    setTabs((x) => [...x, t]);
    setActiveId(t.id);
  };

  const connect = async (host: Host) => {
    if (host.auth === "password" && !(await secretHas(host.id))) setPwPrompt(host);
    else openTab(host);
  };

  const closeTab = (id: string) => {
    setTabs((x) => {
      const rest = x.filter((t) => t.id !== id);
      if (activeId === id) setActiveId(rest.length ? rest[rest.length - 1].id : null);
      return rest;
    });
  };

  const saveHost = async (h: Host, secret: string) => {
    const exists = store.hosts.some((x) => x.id === h.id);
    persist({ ...store, hosts: exists ? store.hosts.map((x) => (x.id === h.id ? h : x)) : [...store.hosts, h] });
    if (secret) await secretSet(h.id, secret).catch((e) => notify(String(e)));
    setHostForm(null);
  };

  const deleteHost = async (h: Host) => {
    if (!confirm(`${h.name} silinsin mi?`)) return;
    persist({ ...store, hosts: store.hosts.filter((x) => x.id !== h.id) });
    secretDelete(h.id).catch(() => {});
  };

  const active = tabs.find((t) => t.id === activeId) ?? null;
  const activeSid = active ? sids[active.id] : undefined;
  const canRun = !!activeSid && statuses[active!.id] === "online";

  const runSnippet = (command: string) => {
    if (activeSid) sshWrite(activeSid, command + "\r");
  };

  const groups = useMemo(() => {
    const q = search.toLowerCase();
    const map = new Map<string, Host[]>();
    store.hosts
      .filter((h) => !q || `${h.name} ${h.host} ${h.group}`.toLowerCase().includes(q))
      .forEach((h) => map.set(h.group, [...(map.get(h.group) ?? []), h]));
    return [...map.entries()];
  }, [store.hosts, search]);

  const paletteItems: PaletteItem[] = [
    ...store.hosts.map((h) => ({ label: `Bağlan: ${h.name}`, hint: `${h.user}@${h.host}`, run: () => connect(h) })),
    ...(canRun ? store.snippets.map((s) => ({ label: `Snippet: ${s.name}`, hint: s.command, run: () => runSnippet(s.command) })) : []),
    { label: "Yeni sunucu ekle", hint: "", run: () => setHostForm({ host: null }) },
    { label: "Snippetleri yönet", hint: "", run: () => setShowSnippets(true) },
  ];

  const dot = (s?: SessionStatus) =>
    ({ online: "bg-emerald-400", connecting: "bg-amberwarm-400", closed: "bg-slate-500", error: "bg-rose-500" })[s ?? "closed"];

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-obsidian-950 text-slate-200 font-sans antialiased">
      <header data-tauri-drag-region className="h-10 bg-obsidian-900/95 border-b border-obsidian-700/80 flex items-center justify-between pl-3 shrink-0">
        <div data-tauri-drag-region className="flex items-center gap-3">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-amberwarm-500 to-amberwarm-600 flex items-center justify-center text-obsidian-950 font-bold text-xs">&gt;_</div>
          <span data-tauri-drag-region className="font-semibold text-[13px] text-slate-100">TeknoTerm</span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-obsidian-800 text-amberwarm-400 border border-obsidian-700">beta</span>
          <button onClick={() => setShowPalette(true)} className="hidden sm:flex items-center gap-2.5 px-2.5 py-1 rounded-md bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-700/90 text-xs text-slate-400">
            <span>Komut paleti veya sunucu atla...</span>
            <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-obsidian-900 border border-obsidian-700">Ctrl+K</kbd>
          </button>
        </div>
        <div className="flex items-center h-10">
          <button onClick={() => setShowSnippets(true)} className="btn-s mr-2">⚡ Snippetler</button>
          <button onClick={() => win.minimize()} className="w-11 h-10 text-slate-400 hover:bg-obsidian-800" title="Küçült">—</button>
          <button onClick={() => win.toggleMaximize()} className="w-11 h-10 text-slate-400 hover:bg-obsidian-800" title="Büyüt">▢</button>
          <button onClick={() => win.close()} className="w-11 h-10 text-slate-400 hover:bg-rose-600 hover:text-white" title="Kapat">✕</button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <aside className="w-72 bg-obsidian-850 border-r border-obsidian-700/80 flex flex-col shrink-0">
          <div className="p-3 border-b border-obsidian-700/70">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Sunucu, IP veya grup ara..." className="inp" />
          </div>
          <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4">
            {loaded && store.hosts.length === 0 && <p className="text-xs text-slate-500 p-2">Henüz sunucu yok. Aşağıdan ekleyin.</p>}
            {groups.map(([g, hs]) => (
              <div key={g}>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-1 mb-1">{g}</div>
                {hs.map((h) => (
                  <div key={h.id} onDoubleClick={() => connect(h)} className="group flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-obsidian-800 cursor-pointer">
                    <span className={`w-1.5 h-1.5 rounded-full ${tabs.some((t) => t.host.id === h.id) ? "bg-emerald-400" : "bg-slate-600"}`} />
                    <div className="flex-1 min-w-0" onClick={() => connect(h)}>
                      <div className="text-xs text-slate-200 truncate">{h.name}</div>
                      <div className="text-[10px] font-mono text-slate-500 truncate">{h.user}@{h.host}:{h.port}</div>
                    </div>
                    <button onClick={() => setHostForm({ host: h })} className="ico opacity-0 group-hover:opacity-100" title="Düzenle">✎</button>
                    <button onClick={() => deleteHost(h)} className="ico opacity-0 group-hover:opacity-100 hover:text-rose-400" title="Sil">✕</button>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="p-3 bg-obsidian-900/70 border-t border-obsidian-700/80">
            <button onClick={() => setHostForm({ host: null })} className="w-full py-2 rounded-lg bg-gradient-to-r from-amberwarm-500 to-amberwarm-600 hover:from-amberwarm-400 hover:to-amberwarm-500 text-obsidian-950 font-semibold text-xs">
              + Yeni Sunucu Ekle
            </button>
          </div>
        </aside>

        <main className="flex-1 flex flex-col bg-obsidian-900 noise-bg overflow-hidden min-w-0">
          <div className="h-10 bg-obsidian-850/90 border-b border-obsidian-700/80 flex items-center px-2 gap-1 overflow-x-auto shrink-0">
            {tabs.map((t) => (
              <div key={t.id} onClick={() => setActiveId(t.id)}
                className={`flex items-center gap-2 pl-3 pr-1.5 h-7 rounded-md text-xs cursor-pointer border ${t.id === activeId ? "bg-obsidian-700 border-obsidian-600 text-slate-100" : "border-transparent text-slate-400 hover:bg-obsidian-800"}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${dot(statuses[t.id])}`} />
                <span className="whitespace-nowrap">{t.host.name}</span>
                <button onClick={(e) => { e.stopPropagation(); closeTab(t.id); }} className="w-5 h-5 rounded hover:bg-obsidian-600 text-slate-500">✕</button>
              </div>
            ))}
            <button onClick={() => setShowPalette(true)} className="w-7 h-7 rounded-md hover:bg-obsidian-800 text-slate-400 shrink-0" title="Yeni oturum (Ctrl+K)">+</button>
          </div>

          {tabs.length === 0 && (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500">Soldan bir sunucuya çift tıklayın ya da Ctrl+K kullanın.</div>
          )}
          {tabs.map((t) => (
            <SessionView
              key={t.id}
              tab={t}
              active={t.id === activeId}
              sid={sids[t.id] ?? null}
              status={statuses[t.id] ?? "connecting"}
              reconnectKey={reconnect[t.id] ?? 0}
              onSid={(sid) => setSids((s) => ({ ...s, [t.id]: sid }))}
              onStatus={(st, msg) => { setStatuses((s) => ({ ...s, [t.id]: st })); if (msg) notify(msg); }}
              onReconnect={() => { setSids((s) => { const n = { ...s }; delete n[t.id]; return n; }); setReconnect((r) => ({ ...r, [t.id]: (r[t.id] ?? 0) + 1 })); }}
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
      {showSnippets && <SnippetsModal snippets={store.snippets} canRun={canRun} onChange={(s) => persist({ ...store, snippets: s })} onRun={(s) => runSnippet(s.command)} onClose={() => setShowSnippets(false)} />}
      {showPalette && <Palette items={paletteItems} onClose={() => setShowPalette(false)} />}
      {toast && <div className="fixed bottom-4 right-4 bg-obsidian-800 border border-amberwarm-500/40 text-slate-100 px-3.5 py-2.5 rounded-lg shadow-xl text-xs z-[60] max-w-md">{toast}</div>}
    </div>
  );
}
