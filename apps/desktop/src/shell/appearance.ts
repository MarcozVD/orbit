/**
 * Appearance (T50 Q30): accent colour, typeface and zoom, applied to `<html>`. The accent and the
 * typeface are stored by T49's `desktop-preferences`; the zoom lives here next to the theme key.
 * Only presets: a free colour picker would break contrast (R3 §3, WCAG 2.2).
 */
import type { DesktopFont, DesktopPreferences } from "../lib/desktop-preferences.ts";

export interface AccentPreset {
  id: string;
  label: string;
  /** CSS token with the colour (styles.css); `null` keeps the Mono ink of the theme. */
  token: string | null;
}

/** Colours live in the token file; the saved preference is the hex the token resolves to (T49 store). */
export const ACCENTS: AccentPreset[] = [
  { id: "mono", label: "Tinta", token: null },
  { id: "blue", label: "Azul", token: "--accent-blue" },
  { id: "green", label: "Verde", token: "--accent-green" },
  { id: "amber", label: "Ámbar", token: "--accent-amber" },
  { id: "violet", label: "Violeta", token: "--accent-violet" },
  { id: "terracotta", label: "Teja", token: "--accent-terracotta" },
];

/** The hex behind a preset, read from the stylesheet; `null` for the theme ink or when it cannot be read. */
export function accentHex(preset: AccentPreset, root: HTMLElement = document.documentElement): string | null {
  if (!preset.token) return null;
  const value = getComputedStyle(root).getPropertyValue(preset.token).trim().toLowerCase();
  return /^#[\da-f]{6}$/.test(value) ? value : null;
}

export const FONTS: { id: DesktopFont; label: string; sample: string }[] = [
  { id: "geist", label: "Geist", sample: "Geist, ui-sans-serif, sans-serif" },
  { id: "system", label: "Del sistema", sample: "ui-sans-serif, system-ui, 'Segoe UI', sans-serif" },
  { id: "serif", label: "Con serifa", sample: "Georgia, 'Iowan Old Style', 'Times New Roman', serif" },
];

/** The persona asked for 90 % by default (T50 item 12), like the web looks at that zoom. */
export const DEFAULT_ZOOM = 0.9;
export const ZOOMS = [0.8, 0.9, 1, 1.1, 1.25];
const ZOOM_KEY = "orbit.desktop.zoom";

export function readZoom(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): number {
  try {
    const value = Number(storage?.getItem(ZOOM_KEY));
    return ZOOMS.includes(value) ? value : DEFAULT_ZOOM;
  } catch {
    return DEFAULT_ZOOM;
  }
}

export function saveZoom(value: number, storage: Pick<Storage, "setItem"> | undefined = globalThis.localStorage): number {
  const zoom = ZOOMS.includes(value) ? value : DEFAULT_ZOOM;
  try {
    storage?.setItem(ZOOM_KEY, String(zoom));
  } catch {
    /* applies for this session */
  }
  return zoom;
}

/** A Tauri command and its arguments; `null` when there is nothing to ask the window. */
export type WindowCall = { cmd: "set_app_zoom"; args: { factor: number } } | { cmd: "set_app_background"; args: { dark: boolean } } | null;

/**
 * "Tamaño de la app" is the WebView's native zoom (T57). CSS `zoom` on `<html>` used to scale the page
 * without resizing its viewport, so at 100 %+ the edges were cut and at 80 % the bottom bar floated.
 * The browser preview keeps its own zoom (Ctrl + / Ctrl −).
 */
export function zoomCall(zoom: number, inTauri: boolean): WindowCall {
  if (!inTauri) return null;
  return { cmd: "set_app_zoom", args: { factor: ZOOMS.includes(zoom) ? zoom : DEFAULT_ZOOM } };
}

/** The window background follows the theme so resizing never flashes a pale band (T57). */
export function backgroundCall(dark: boolean, inTauri: boolean): WindowCall {
  return inTauri ? { cmd: "set_app_background", args: { dark } } : null;
}

async function callWindow(call: WindowCall): Promise<void> {
  if (!call) return;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke(call.cmd, call.args);
  } catch (error) {
    console.warn(`orbit: ${call.cmd} failed`, error);
  }
}

const inTauri = (): boolean => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export const applyZoom = (zoom: number): Promise<void> => callWindow(zoomCall(zoom, inTauri()));
export const syncWindowBackground = (dark: boolean): Promise<void> => callWindow(backgroundCall(dark, inTauri()));

/** Accent and typeface on `<html>`. The zoom is never CSS (see `zoomCall`). */
export function applyAppearance(prefs: DesktopPreferences, root: HTMLElement = document.documentElement): void {
  if (prefs.accent) {
    root.dataset.accent = "custom";
    root.style.setProperty("--accent-user", prefs.accent);
  } else {
    delete root.dataset.accent;
    root.style.removeProperty("--accent-user");
  }
  if (prefs.font === "geist") delete root.dataset.font;
  else root.dataset.font = prefs.font;
  root.style.removeProperty("zoom");
}
