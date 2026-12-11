import { Copy, Minus, Square, X } from "lucide-react";
import { useEffect, useState } from "react";
import { insideTauri } from "../api/config.ts";
import { t } from "../i18n.ts";

type Action = "minimize" | "toggleMaximize" | "close";

async function withWindow<T>(run: (win: Awaited<ReturnType<typeof getWindow>>) => Promise<T>): Promise<T> {
  return run(await getWindow());
}
async function getWindow() {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  return getCurrentWindow();
}

/** Minimize / maximize / close, inside the top bar (D56). Nothing in the browser. */
export function WindowControls() {
  const [maximized, setMaximized] = useState(false);
  useEffect(() => {
    if (!insideTauri()) return;
    let off: (() => void) | undefined;
    let alive = true;
    void withWindow(async (win) => {
      if (alive) setMaximized(await win.isMaximized().catch(() => false));
      off = await win.onResized(async () => alive && setMaximized(await win.isMaximized().catch(() => false)));
    }).catch(() => undefined);
    return () => {
      alive = false;
      off?.();
    };
  }, []);
  if (!insideTauri()) return null;
  const run = (action: Action) => void withWindow((win) => win[action]());
  const btn = "flex h-full w-11 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
  return (
    <div className="flex h-full items-stretch" data-testid="window-controls">
      <button type="button" className={btn} aria-label={t("window.minimize")} onClick={() => run("minimize")}>
        <Minus className="size-4" />
      </button>
      <button type="button" className={btn} aria-label={maximized ? t("window.restore") : t("window.maximize")} onClick={() => run("toggleMaximize")}>
        {maximized ? <Copy className="size-3.5" /> : <Square className="size-3.5" />}
      </button>
      <button type="button" className={`${btn} hover:!bg-danger hover:!text-accent-foreground`} aria-label={t("window.close")} onClick={() => run("close")}>
        <X className="size-4" />
      </button>
    </div>
  );
}
