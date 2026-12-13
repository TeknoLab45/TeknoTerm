import { useEffect, useRef, useState } from "react";
import { termTheme } from "../lib/terminalThemes";
import { getSettings, useSettings } from "../lib/settings";
import { resolveTerm, setTermTheme, useTermTheme } from "../lib/termTheme";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { readText, writeText } from "@tauri-apps/plugin-clipboard-manager";
import { Copy, Eraser, ExternalLink, Link2, Loader2, Moon, Sun, RotateCw, TextSelect, ClipboardPaste } from "../lib/icons";
import { knownHostsDelete, localClose, localOpen, localResize, localStart, localWrite, openUrl, onSshClose, onSshData, sshConnect, sshDisconnect, sshResize, sshWrite } from "../lib/api";
import { isLocal, shellLabel } from "../lib/local";
import { statusColor, type SessionStatus } from "../lib/status";
import { useMenu, type MenuItem } from "./ContextMenu";
import type { Tab } from "../types";
import { useT } from "../lib/i18n";

interface Props {
  tab: Tab;
  active: boolean;
  visible: boolean;
  status: SessionStatus;
  errorMsg: string | null;
  onSid: (sid: string) => void;
  onStatus: (status: SessionStatus, message?: string) => void;
  onReconnect: () => void;
  reconnectKey: number;
}

export default function TerminalView({ tab, active, visible, status, errorMsg, onSid, onStatus, onReconnect, reconnectKey }: Props) {
  const t = useT();
  const local = isLocal(tab);
  const el = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const sidRef = useRef<string | null>(null);
  const openMenu = useMenu();

  const hoverUrl = useRef<string | null>(null);
  const theme = useTermTheme();
  const st = useSettings().terminal;
  const stRef = useRef(st);
  stRef.current = st;
  const [bell, setBell] = useState(false);
  // Ayarlar/tema değişince açık terminale oturum kopmadan uygulanır
  useEffect(() => {
    const t = termRef.current;
    if (!t) return;
    t.options.theme = termTheme(st.colorScheme, theme);
    t.options.fontFamily = `"${st.fontFamily}", monospace`;
    t.options.fontSize = st.fontSize;
    t.options.lineHeight = st.lineHeight;
    t.options.letterSpacing = st.letterSpacing;
    t.options.cursorStyle = st.cursorStyle;
    t.options.cursorBlink = st.cursorBlink;
    t.options.scrollback = st.scrollback;
    if (el.current && el.current.offsetParent !== null) requestAnimationFrame(() => fitRef.current?.fit());
  }, [st, theme]);

  useEffect(() => {
    const c = getSettings().terminal;
    const term = new Terminal({
      fontFamily: `"${c.fontFamily}", monospace`,
      fontSize: c.fontSize,
      lineHeight: c.lineHeight,
      letterSpacing: c.letterSpacing,
      cursorStyle: c.cursorStyle,
      cursorBlink: c.cursorBlink,
      scrollback: c.scrollback,
      theme: termTheme(c.colorScheme, resolveTerm()),
    });
    term.onSelectionChange(() => {
      if (stRef.current.copyOnSelect && term.hasSelection()) writeText(term.getSelection()).catch(() => {});
    });
    let bellT: number | undefined;
    term.onBell(() => {
      if (stRef.current.bell !== "visual") return;
      setBell(true);
      window.clearTimeout(bellT);
      bellT = window.setTimeout(() => setBell(false), 250);
    });
    // Metin seçiliyken Ctrl+C kopyalar (terminale ^C göndermez); seçim yoksa ^C normal gider.
    term.attachCustomKeyEventHandler((e) => {
      // Ctrl+V / Ctrl+Shift+V: panodan yapıştır (WebView'da yerel paste olayına güvenme)
      if (e.type === "keydown" && e.ctrlKey && !e.altKey && e.key.toLowerCase() === "v") {
        e.preventDefault();
        readText().then((t) => { if (t) { term.clearSelection(); term.paste(t); term.refresh(0, term.rows - 1); } }).catch(() => {});
        return false;
      }
      if (e.type === "keydown" && e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "c" && term.hasSelection()) {
        const sel = term.getSelection();
        writeText(sel).catch(() => {});
        term.clearSelection();
        term.refresh(0, term.rows - 1);
        return false;
      }
      return true;
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.loadAddon(new WebLinksAddon(
      (e, uri) => { if (e.button === 0 && (e.ctrlKey || e.metaKey)) openUrl(uri).catch(() => {}); }, // yalnız Ctrl+sol tık açar (düz tık seçim içindir); sağ tık menüsünde aç/kopyala var
      { hover: (_e, text) => { hoverUrl.current = text; }, leave: () => { hoverUrl.current = null; } },
    ));
    term.open(el.current!);
    fit.fit();
    termRef.current = term;
    fitRef.current = fit;

    let disposed = false;
    const unlisten: Array<() => void> = [];
    onStatus("connecting");

    (async () => {
      try {
        const sid = local ? await localOpen(getSettings().terminal.localShell, term.cols, term.rows) : await sshConnect(tab.host, tab.secret ?? null, term.cols, term.rows);
        if (disposed) {
          (local ? localClose : sshDisconnect)(sid);
          return;
        }
        sidRef.current = sid;
        unlisten.push(await onSshData(sid, (b) => term.write(b)));
        unlisten.push(
          await onSshClose(sid, () => {
            term.writeln(`\r\n\x1b[90m[${t("term.closed")}]\x1b[0m`);
            onStatus("closed");
          }),
        );
        term.onData((d) => (local ? localWrite : sshWrite)(sid, d).catch(() => {}));
        term.onResize(({ cols, rows }) => (local ? localResize : sshResize)(sid, cols, rows).catch(() => {}));
        if (local) await localStart(sid); // dinleyiciler hazır: kabuk çıktısı artık akabilir
        onSid(sid);
        onStatus("online");
        term.focus();
      } catch (e) {
        onStatus("error", String(e));
      }
    })();

    const ro = new ResizeObserver(() => {
      if (el.current && el.current.offsetParent !== null) fit.fit();
    });
    ro.observe(el.current!);

    return () => {
      disposed = true;
      ro.disconnect();
      unlisten.forEach((u) => u());
      if (sidRef.current) (local ? localClose : sshDisconnect)(sidRef.current);
      term.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reconnectKey]);

  useEffect(() => {
    if (active && visible) {
      requestAnimationFrame(() => {
        fitRef.current?.fit();
        termRef.current?.focus();
      });
    }
  }, [active, visible]);

  const paste = async () => {
    const t = await readText().catch(() => "");
    if (t) termRef.current?.paste(t);
  };
  const copy = async () => {
    const s = termRef.current?.getSelection();
    if (s) await writeText(s).catch(() => {});
  };
  const clear = () => { termRef.current?.clear(); termRef.current?.focus(); };

  const h = tab.host;
  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0">
      <div className="h-8 bg-obsidian-850/80 border-b border-obsidian-700/60 px-3 flex items-center justify-between text-[11px] shrink-0">
        <div className="flex items-center gap-2 font-mono text-slate-400 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${statusColor(status)}`} />
          <span className="truncate">{local ? t("local.label", { shell: shellLabel(st.localShell) }) : `SSH • ${h.user}@${h.host}:${h.port}`}</span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-500 whitespace-nowrap">UTF-8 • xterm-256color</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => { setTermTheme(theme === "dark" ? "light" : "dark"); termRef.current?.focus(); }}
            onContextMenu={(e) => openMenu(e, [{ label: t("term.followApp"), onClick: () => setTermTheme(null) }])}
            className="flex items-center gap-1 text-slate-400 hover:text-slate-200 px-1.5 py-0.5 rounded hover:bg-obsidian-800"
            title={theme === "dark" ? t("term.makeLight") : t("term.makeDark")}
          >
            {theme === "dark" ? <Sun size={12} /> : <Moon size={12} />} {theme === "dark" ? t("theme.light") : t("theme.dark")}
          </button>
          <button onClick={clear} className="flex items-center gap-1 text-slate-400 hover:text-slate-200 px-1.5 py-0.5 rounded hover:bg-obsidian-800">
            <Eraser size={12} /> {t("term.clear")}
          </button>
        </div>
      </div>
      <div
        className={`flex-1 min-h-0 relative bg-term-bg ${theme}`}
        onContextMenu={(e) => {
          if (st.rightClick === "paste" && !hoverUrl.current) {
            e.preventDefault();
            if (status === "online") paste();
            return;
          }
          openMenu(e, [
            ...(hoverUrl.current ? ((u: string): MenuItem[] => [
              { label: t("term.openLink"), icon: <ExternalLink size={13} />, onClick: () => { openUrl(u).catch(() => {}); } },
              { label: t("term.copyLink"), icon: <Link2 size={13} />, onClick: () => { writeText(u).catch(() => {}); } },
              "sep" as const,
            ])(hoverUrl.current) : []),
            { label: t("term.copy"), icon: <Copy size={13} />, disabled: !termRef.current?.hasSelection(), onClick: copy },
            { label: t("term.paste"), icon: <ClipboardPaste size={13} />, disabled: status !== "online", onClick: paste },
            { label: t("term.selectAll"), icon: <TextSelect size={13} />, onClick: () => termRef.current?.selectAll() },
            "sep",
            { label: t("term.clear"), icon: <Eraser size={13} />, onClick: clear },
          ]);
        }}
      >
        {bell && <div className="absolute inset-0 z-10 pointer-events-none ring-2 ring-inset ring-amberwarm-500/70" />}
        <div ref={el} className="absolute inset-0" />
        {(status === "connecting" || status === "error") && (
          <div className="absolute inset-0 bg-term-bg/90 flex flex-col items-center justify-center gap-3 text-xs z-10">
            {status === "connecting" ? (
              <>
                <Loader2 size={22} className="animate-spin text-accent" />
                <span className="text-slate-300 font-mono">{local ? t("local.starting") : t("term.connecting", { who: `${h.user}@${h.host}:${h.port}` })}</span>
              </>
            ) : (
              <>
                <span className="text-danger max-w-md text-center px-4">{(errorMsg ?? t("term.connError")).replace("[HOSTKEY_CHANGED] ", "")}</span>
                {errorMsg?.includes("[HOSTKEY_CHANGED]") && (
                  <button
                    onClick={() => knownHostsDelete(`${h.host}:${h.port}`).then(onReconnect).catch((e) => onStatus("error", String(e)))}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-danger/20 hover:bg-danger/30 text-danger font-semibold"
                  >
                    <Eraser size={13} /> {t("term.clearHostKey")}
                  </button>
                )}
                <button onClick={onReconnect} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amberwarm-500 hover:bg-amberwarm-400 text-[#090A0D] font-semibold">
                  <RotateCw size={13} /> {t("menu.reconnect")}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
