/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      colors: {
        obsidian: {
          950: "#090A0D", 900: "#0D0F12", 850: "#13161B", 800: "#181C23",
          750: "#1E232C", 700: "#242933", 600: "#2F3644",
        },
        amberwarm: { 400: "#FBBF24", 500: "#F59E0B", 600: "#E86F3A" },
      },
    },
  },
  plugins: [],
};
