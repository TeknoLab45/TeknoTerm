import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { onSshClose, onSshData, sshConnect, sshDisconnect, sshResize, sshWrite } from "../lib/api";
import type { Tab } from "../types";

export type SessionStatus = "connecting" | "online" | "closed" | "error";

interface Props {
  tab: Tab;
  active: boolean;
  onSid: (sid: string) => void;
  onStatus: (status: SessionStatus, message?: string) => void;
  reconnectKey: number;
}

export default function TerminalView({ tab, active, onSid, onStatus, reconnectKey }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const sidRef = useRef<string | null>(null);

  useEffect(() => {
    const term = new Terminal({
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: 13,
      cursorBlink: true,
      scrollback: 5000,
      theme: { background: "#0a0c0f", foreground: "#e2e8f0", cursor: "#fbbf24", selectionBackground: "#2f3644" },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el.current!);
    fit.fit();
    termRef.current = term;
    fitRef.current = fit;

    let disposed = false;
    const unlisten: Array<() => void> = [];
    onStatus("connecting");
    term.writeln(`\x1b[90m${tab.host.user}@${tab.host.host}:${tab.host.port} bağlanılıyor...\x1b[0m`);

    (async () => {
      try {
        const sid = await sshConnect(tab.host, tab.secret ?? null, term.cols, term.rows);
        if (disposed) {
          sshDisconnect(sid);
          return;
        }
        sidRef.current = sid;
        unlisten.push(await onSshData(sid, (b) => term.write(b)));
        unlisten.push(
          await onSshClose(sid, () => {
            term.writeln("\r\n\x1b[90m[bağlantı kapandı]\x1b[0m");
            onStatus("closed");
          }),
        );
        term.onData((d) => sshWrite(sid, d));
        term.onResize(({ cols, rows }) => sshResize(sid, cols, rows));
        onSid(sid);
        onStatus("online");
        term.focus();
      } catch (e) {
        term.writeln(`\r\n\x1b[31mHata: ${String(e)}\x1b[0m`);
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
      if (sidRef.current) sshDisconnect(sidRef.current);
      term.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reconnectKey]);

  useEffect(() => {
    if (active) {
      requestAnimationFrame(() => {
        fitRef.current?.fit();
        termRef.current?.focus();
      });
    }
  }, [active]);

  return <div ref={el} className="flex-1 min-h-0 bg-[#0a0c0f]" />;
}
