import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Desktop targets WebView2 (Windows), WebKit (macOS) and WebKitGTK (Linux); chrome105 covers them.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Tauri prints its own build output; let it own the terminal.
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    // Rust changes must not restart the UI dev server.
    watch: { ignored: ["**/src-tauri/**"] },
  },
  build: {
    target: "chrome105",
    sourcemap: true,
  },
});
