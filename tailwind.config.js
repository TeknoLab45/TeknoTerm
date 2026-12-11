/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      boxShadow: { pop: "var(--shadow-pop)" },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      colors: {
        obsidian: Object.fromEntries(
          [950, 900, 850, 800, 750, 700, 600].map((k) => [k, `rgb(var(--o-${k}) / <alpha-value>)`])
        ),
        slate: Object.fromEntries(
          [100, 200, 300, 400, 500, 600].map((k) => [k, `rgb(var(--s-${k}) / <alpha-value>)`])
        ),
        ...Object.fromEntries(
          ["accent", "accent-strong", "danger", "success", "info", "warn", "term-bg", "editor-bg", "chart-cpu", "chart-ram", "chart-rx", "chart-tx"]
            .map((k) => [k, `rgb(var(--${k}) / <alpha-value>)`])
        ),
        overlay: "var(--overlay)",
        amberwarm: { 400: "#FBBF24", 500: "#F59E0B", 600: "#E86F3A" },
      },
    },
  },
  plugins: [],
};
