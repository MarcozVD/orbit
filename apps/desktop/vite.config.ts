import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

// Desktop targets WebView2 (Windows), WebKit (macOS) and WebKitGTK (Linux); chrome105 covers them.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // shadcn components live in @orbit/ui and import each other with the "@/" alias.
  resolve: { alias: { "@": fileURLToPath(new URL("../../packages/ui/src", import.meta.url)) } },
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
    // Release builds ship no source maps (they would expose the source); `tauri build --debug` keeps them.
    sourcemap: Boolean(process.env.TAURI_ENV_DEBUG === "true"),
  },
});
