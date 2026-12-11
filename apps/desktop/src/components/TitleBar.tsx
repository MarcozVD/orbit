import type { ReactNode } from "react";
import { Minus, Square, X } from "lucide-react";
import { insideTauri } from "../api/config.ts";
import { t } from "../i18n.ts";

async function withWindow(action: "minimize" | "toggleMaximize" | "close") {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const win = getCurrentWindow();
  await win[action]();
}

/** Own title bar (D20): drag zone, workspace actions and desktop window controls. */
export function TitleBar({ actions }: { actions?: ReactNode }) {
  const native = insideTauri();
  if (!native && !actions) return null;
  const btn = "flex h-8 w-11 cursor-pointer items-center justify-center rounded-control text-muted-foreground hover:bg-muted";
  return (
    <div className="flex h-8 shrink-0 items-center justify-between" data-testid="titlebar">
      <div data-tauri-drag-region className="h-full flex-1 select-none px-3 text-xs text-muted-foreground">
        Orbit
      </div>
      <div className="flex items-center">
        {actions}
        {native && <>
        <button type="button" className={btn} aria-label={t("window.minimize")} onClick={() => void withWindow("minimize")}>
          <Minus className="size-4" />
        </button>
        <button type="button" className={btn} aria-label={t("window.maximize")} onClick={() => void withWindow("toggleMaximize")}>
          <Square className="size-3.5" />
        </button>
        <button type="button" className={`${btn} hover:!bg-danger-soft hover:!text-danger`} aria-label={t("window.close")} onClick={() => void withWindow("close")}>
          <X className="size-4" />
        </button>
        </>}
      </div>
    </div>
  );
}
