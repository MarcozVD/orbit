/**
 * Windows notifications for Orbit's proactive notices (T22).
 *
 * The plugin is loaded only inside Tauri and only when a notice is actually shown, so the
 * browser build (and its tests) never touch it. Permission is requested once, on the first
 * notification, and a denied permission simply means the in-app notice stays as the only door.
 *
 * A desktop toast tap is reported by the plugin as action `tap`; the numeric notification id
 * maps back to the notice so the app can focus the window and open the right module.
 */

import { insideTauri } from "../api/config.ts";

export interface DesktopNotice {
  /** Stable key (the notice or question id). */
  key: string;
  title: string;
  body: string;
  canShow?: () => boolean;
  /** Called when the person taps the toast. */
  onOpen: () => void;
}

/** Toast only when the person is not already looking at Orbit. */
export function shouldNotifyDesktop(window: {
  focused: boolean;
  minimized: boolean;
  visible: boolean;
}): boolean {
  return !window.focused || window.minimized || !window.visible;
}

const actions = new Map<number, () => void>();
let listener: Promise<void> | null = null;

/** Deterministic 32-bit id: the plugin needs an int and the OS shows one toast per id. */
export function numericId(key: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % 2_147_483_647 || 1;
}

async function ensureTapListener(): Promise<void> {
  if (listener) return listener;
  listener = (async () => {
    try {
      const { onAction } = await import("@tauri-apps/plugin-notification");
      await onAction((event) => {
        if (event.actionId !== "tap") return;
        const id = event.notification?.id;
        if (typeof id !== "number") return;
        actions.get(id)?.();
      });
    } catch {
      // Older shells or a denied capability: in-app notices keep working.
    }
  })();
  return listener;
}

/** Shows one Windows toast. Returns false when the app cannot (browser, no permission…). */
export async function showDesktopNotice(notice: DesktopNotice): Promise<boolean> {
  // HUECO: an unpackaged dev build shows the toast under the console's name (Windows
  // PowerShell); an installed build shows Orbit. Only affects the dev demo label.
  if (!insideTauri() || notice.canShow?.() === false) return false;
  try {
    const { isPermissionGranted, requestPermission, sendNotification } = await import(
      "@tauri-apps/plugin-notification"
    );
    let granted = await isPermissionGranted();
    if (!granted) granted = (await requestPermission()) === "granted";
    if (!granted) return false;
    await ensureTapListener();
    if (notice.canShow?.() === false) return false;
    const id = numericId(notice.key);
    actions.set(id, notice.onOpen);
    sendNotification({ id, title: notice.title, body: notice.body });
    return true;
  } catch {
    return false;
  }
}

/** Current focus/minimize/visibility of the Orbit window (false outside Tauri). */
export async function windowState(): Promise<{
  focused: boolean;
  minimized: boolean;
  visible: boolean;
}> {
  if (!insideTauri()) return { focused: true, minimized: false, visible: true };
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const window = getCurrentWindow();
    const [focused, minimized, visible] = await Promise.all([
      window.isFocused(),
      window.isMinimized(),
      window.isVisible(),
    ]);
    return { focused, minimized, visible };
  } catch {
    return { focused: true, minimized: false, visible: true };
  }
}

/** Brings Orbit to the front (used when a toast is tapped, before opening the module). */
export async function focusWindow(): Promise<void> {
  if (!insideTauri()) return;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const window = getCurrentWindow();
    await window.show();
    await window.unminimize();
    await window.setFocus();
  } catch {
    // Focus is best effort; the module still opens in the app.
  }
}
