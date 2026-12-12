/**
 * Orbit is an app, not a web page (T32): the browser's own shortcuts and menus are blocked when it
 * runs inside the desktop shell. These are the pure decisions; `shell/Kiosk.tsx` wires them to the DOM.
 */

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

const BLOCKED_WITH_CTRL = new Set(["r", "p", "f", "g", "u", "s", "o", "j", "+", "=", "-", "_", "0"]);

/** True for reload, print, find, zoom, view-source, save/open and the dev-tools shortcuts. Ctrl+K, Ctrl+J (assistant) and editing keys pass. */
export function isBrowserShortcut(e: KeyLike): boolean {
  const key = e.key.toLowerCase();
  if (key === "f5" || key === "f12" || key === "f3") return true;
  if (key === "arrowleft" && e.altKey) return true; // browser back
  if (key === "arrowright" && e.altKey) return true; // browser forward
  const ctrl = e.ctrlKey || e.metaKey;
  if (!ctrl) return false;
  if (key === "j") return false; // the assistant uses Ctrl+J
  if (e.shiftKey && (key === "i" || key === "c" || key === "j" || key === "r")) return true; // dev tools, hard reload
  return BLOCKED_WITH_CTRL.has(key);
}

export type ContextTarget = { editable: boolean; hasSelection: boolean; itemId: string | null };

export interface ContextAction {
  id: "cut" | "copy" | "paste" | "selectAll" | "openItem";
  label: string;
}

/** Entries of the own context menu for what was right-clicked. */
export function contextActions(target: ContextTarget): ContextAction[] {
  const actions: ContextAction[] = [];
  if (target.itemId) actions.push({ id: "openItem", label: "Abrir" });
  if (target.editable) {
    if (target.hasSelection) actions.push({ id: "cut", label: "Cortar" });
    if (target.hasSelection) actions.push({ id: "copy", label: "Copiar" });
    actions.push({ id: "paste", label: "Pegar" });
    actions.push({ id: "selectAll", label: "Seleccionar todo" });
  } else if (target.hasSelection) {
    // Outside text fields only selected text (a message, a document) offers Copiar (T77); the app's
    // chrome gets no menu at all.
    actions.push({ id: "copy", label: "Copiar" });
  }
  return actions;
}
