import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    // Rust derleme çıktısı (src-tauri/target) izlenmesin: cargo dosyaları kilitliyken EBUSY verir
    watch: { ignored: ["**/src-tauri/**"] },
  },
  build: { target: "chrome105", sourcemap: false },
});
