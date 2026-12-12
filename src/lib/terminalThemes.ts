import type { ITheme } from "@xterm/xterm";
import type { Resolved } from "./theme";

export const terminalThemes: Record<Resolved, ITheme> = {
  dark: {
    background: "#0a0c0f", foreground: "#e2e8f0", cursor: "#fbbf24", cursorAccent: "#0a0c0f", selectionBackground: "#2f3644",
    black: "#000000", red: "#cd3131", green: "#0dbc79", yellow: "#e5e510", blue: "#2472c8", magenta: "#bc3fbc", cyan: "#11a8cd", white: "#e5e5e5",
    brightBlack: "#666666", brightRed: "#f14c4c", brightGreen: "#23d18b", brightYellow: "#f5f543", brightBlue: "#3b8eea",
    brightMagenta: "#d670d6", brightCyan: "#29b8db", brightWhite: "#ffffff",
  },
  // Açık zemin (#FBFBFC) üzerinde her renk >= 4.5:1
  light: {
    background: "#fbfbfc", foreground: "#1f2937", cursor: "#b45309", cursorAccent: "#fbfbfc",
    selectionBackground: "#cfe3ff", selectionForeground: "#0f172a",
    black: "#1f2937", red: "#b91c1c", green: "#15803d", yellow: "#a16207", blue: "#1d4ed8", magenta: "#a21caf", cyan: "#0e7490", white: "#6b7280",
    brightBlack: "#4b5563", brightRed: "#dc2626", brightGreen: "#047857", brightYellow: "#b45309", brightBlue: "#2563eb",
    brightMagenta: "#9333ea", brightCyan: "#0369a1", brightWhite: "#374151",
  },
};

const dracula: ITheme = {
  background: "#282a36", foreground: "#f8f8f2", cursor: "#f8f8f2", cursorAccent: "#282a36", selectionBackground: "#44475a",
  black: "#21222c", red: "#ff5555", green: "#50fa7b", yellow: "#f1fa8c", blue: "#bd93f9", magenta: "#ff79c6", cyan: "#8be9fd", white: "#f8f8f2",
  brightBlack: "#6272a4", brightRed: "#ff6e6e", brightGreen: "#69ff94", brightYellow: "#ffffa5", brightBlue: "#d6acff",
  brightMagenta: "#ff92df", brightCyan: "#a4ffff", brightWhite: "#ffffff",
};
const nord: ITheme = {
  background: "#2e3440", foreground: "#d8dee9", cursor: "#d8dee9", cursorAccent: "#2e3440", selectionBackground: "#434c5e",
  black: "#3b4252", red: "#bf616a", green: "#a3be8c", yellow: "#ebcb8b", blue: "#81a1c1", magenta: "#b48ead", cyan: "#88c0d0", white: "#e5e9f0",
  brightBlack: "#4c566a", brightRed: "#bf616a", brightGreen: "#a3be8c", brightYellow: "#ebcb8b", brightBlue: "#81a1c1",
  brightMagenta: "#b48ead", brightCyan: "#8fbcbb", brightWhite: "#eceff4",
};
const solarized: ITheme = {
  background: "#002b36", foreground: "#93a1a1", cursor: "#93a1a1", cursorAccent: "#002b36", selectionBackground: "#073642",
  black: "#073642", red: "#dc322f", green: "#859900", yellow: "#b58900", blue: "#268bd2", magenta: "#d33682", cyan: "#2aa198", white: "#eee8d5",
  brightBlack: "#586e75", brightRed: "#cb4b16", brightGreen: "#586e75", brightYellow: "#657b83", brightBlue: "#839496",
  brightMagenta: "#6c71c4", brightCyan: "#93a1a1", brightWhite: "#fdf6e3",
};
export const schemeList: Array<{ value: "auto" | "dracula" | "nord" | "solarized"; theme?: ITheme }> = [
  { value: "auto" }, { value: "dracula", theme: dracula }, { value: "nord", theme: nord }, { value: "solarized", theme: solarized },
];
/** Seçili renk şemasına göre xterm teması ("auto": uygulama temasına uyar). */
export const termTheme = (scheme: string, resolved: Resolved): ITheme =>
  schemeList.find((x) => x.value === scheme)?.theme ?? terminalThemes[resolved];
