import type { Host, Settings, Tab } from "../types";

/** Yerel terminalin sözde sunucu kaydı: store'a yazılmaz, yedeğe/Dashboard'a girmez. */
export const LOCAL_ID = "__local__";
export const LOCAL_HOST: Host = { id: LOCAL_ID, name: "Yerel terminal", group: "", host: "localhost", port: 0, user: "", auth: "password" };

export const isLocal = (t: Pick<Tab, "kind">) => t.kind === "local";

/** Kenar çubuğunda ve sekme üstünde gösterilen kabuk adı. */
export const shellLabel = (s: Settings["terminal"]["localShell"]) =>
  s === "pwsh" ? "PowerShell 7" : s === "cmd" ? "cmd" : "PowerShell";
