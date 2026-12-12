import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Static site: no backend, no API calls. `strictPort` keeps the demo URL predictable.
// Two pages: the landing and the assistant demo it embeds (the app's real components, in an iframe
// so the app's tokens never mix with the landing's).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // shadcn components in @orbit/ui import each other with the "@/" alias (same as the desktop).
  resolve: { alias: { "@": here("../../packages/ui/src") } },
  server: { port: 4180, strictPort: true },
  preview: { port: 4180, strictPort: true },
  build: {
    target: "chrome105",
    sourcemap: false,
    rollupOptions: { input: { main: here("index.html"), asistente: here("demo-asistente.html") } },
  },
});
