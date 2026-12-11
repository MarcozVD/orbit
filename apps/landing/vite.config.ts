import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Static one-page site: no backend, no API calls. `strictPort` keeps the demo URL predictable.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 4180, strictPort: true },
  preview: { port: 4180, strictPort: true },
  build: { target: "chrome105", sourcemap: false },
});

