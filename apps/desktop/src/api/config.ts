import type { ApiConfig } from "./types.ts";

const DEFAULT_BASE = "http://127.0.0.1:8765";

interface TauriWindow {
  __TAURI_INTERNALS__?: unknown;
}

export const insideTauri = (): boolean => typeof window !== "undefined" && "__TAURI_INTERNALS__" in (window as TauriWindow);

/**
 * Where the local API lives. Inside Tauri the `api_config` command answers `{ base_url, token }`;
 * in the browser it comes from `VITE_ORBIT_API` / `VITE_ORBIT_TOKEN` (`apps/desktop/.env.local`).
 */
export async function resolveApiConfig(): Promise<ApiConfig> {
  if (insideTauri()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const cfg = await invoke<{ base_url: string; token: string }>("api_config");
      return { baseUrl: cfg.base_url, token: cfg.token };
    } catch {
      // The command ships with T2; until then fall through to the env / default values.
    }
  }
  const env = import.meta.env as Record<string, string | undefined>;
  return { baseUrl: env.VITE_ORBIT_API ?? DEFAULT_BASE, token: env.VITE_ORBIT_TOKEN ?? "" };
}
