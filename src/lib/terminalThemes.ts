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
