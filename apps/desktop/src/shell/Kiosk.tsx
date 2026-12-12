import { useEffect, useRef, useState } from "react";
import { insideTauri } from "../api/config.ts";
import { contextActions, isBrowserShortcut, type ContextAction, type ContextTarget } from "../lib/kiosk.ts";
import { popIn } from "./motion.ts";

const isEditable = (el: Element | null): el is HTMLInputElement | HTMLTextAreaElement =>
  el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable);

/**
 * Orbit behaves as an app, not a web page (T32): inside the desktop shell the browser's context menu,
 * reload / print / find / zoom shortcuts and image dragging are blocked, and a context menu of our own
 * offers copy / paste / select all (and "Abrir" on elements that carry `data-item-id`).
 */
export function Kiosk({ onOpenItem }: { onOpenItem?: (id: string) => void }) {
  const [menu, setMenu] = useState<{ x: number; y: number; actions: ContextAction[]; target: Element | null; itemId: string | null } | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const active = insideTauri();

  useEffect(() => {
    if (!active) return;
    const onContext = (e: MouseEvent) => {
      e.preventDefault();
      const el = e.target instanceof Element ? e.target : null;
      const editable = isEditable(el);
      const selection = window.getSelection()?.toString() ?? "";
      const itemId = el?.closest("[data-item-id]")?.getAttribute("data-item-id") ?? null;
      const target: ContextTarget = { editable, hasSelection: editable ? (el as HTMLInputElement).selectionStart !== (el as HTMLInputElement).selectionEnd : selection.length > 0, itemId };
      const actions = contextActions(target);
      // Nothing to offer (buttons, panels): no menu, like a desktop app (T77).
      setMenu(actions.length ? { x: e.clientX, y: e.clientY, actions, target: el, itemId } : null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (isBrowserShortcut(e)) e.preventDefault();
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) e.preventDefault(); // pinch / ctrl+wheel zoom
    };
    const onDrag = (e: DragEvent) => {
      if (e.target instanceof HTMLImageElement) e.preventDefault();
    };
    window.addEventListener("contextmenu", onContext);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("dragstart", onDrag);
    return () => {
      window.removeEventListener("contextmenu", onContext);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("dragstart", onDrag);
    };
  }, [active]);

  useEffect(() => (menu ? popIn(panel.current, -4) : undefined), [menu]);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("mousedown", close);
    window.addEventListener("blur", close);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("blur", close);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [menu]);

  if (!menu) return null;
  const run = async (action: ContextAction["id"]) => {
    const el = menu.target;
    setMenu(null);
    if (action === "openItem" && menu.itemId) return onOpenItem?.(menu.itemId);
    if (isEditable(el)) {
      el.focus();
      if (action === "selectAll") return void el.select?.();
      if (action === "paste") {
        const text = await navigator.clipboard.readText().catch(() => "");
        if (text && "setRangeText" in el) {
          el.setRangeText(text, el.selectionStart ?? 0, el.selectionEnd ?? 0, "end");
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
        return;
      }
      if (action === "copy" || action === "cut") {
        const text = el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0);
        await navigator.clipboard.writeText(text).catch(() => undefined);
        if (action === "cut" && "setRangeText" in el) {
          el.setRangeText("", el.selectionStart ?? 0, el.selectionEnd ?? 0, "end");
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
      return;
    }
    if (action === "selectAll") return void document.execCommand("selectAll");
    if (action === "copy") await navigator.clipboard.writeText(window.getSelection()?.toString() ?? "").catch(() => undefined);
  };
  return (
    <div ref={panel} role="menu" className="fixed z-[2200] min-w-44 rounded-card border border-border bg-surface p-1" style={{ left: Math.min(menu.x, window.innerWidth - 190), top: Math.min(menu.y, window.innerHeight - 40 * menu.actions.length - 16) }} onMouseDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
      {menu.actions.map((a) => (
        <button key={a.id} type="button" role="menuitem" onClick={() => void run(a.id)} className="flex w-full cursor-pointer items-center rounded-control px-2.5 py-1.5 text-left text-sm hover:bg-muted">
          {a.label}
        </button>
      ))}
    </div>
  );
}
