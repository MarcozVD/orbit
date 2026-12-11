import type { ReactNode } from "react";
import { TooltipProvider } from "../components/tooltip";
import { ToastProvider } from "../components/toast";

/**
 * Solid frame (D34): title bar on top, thin rail on the left, the board filling the rest and the
 * assistant bar pinned at the bottom, outside the modules. Flat surfaces, 1 px borders, no shadows.
 */
export function AppShell({ titleBar, sidebar, bottom, children }: { titleBar?: ReactNode; sidebar: ReactNode; bottom?: ReactNode; children: ReactNode }) {
  return (
    <TooltipProvider>
      <ToastProvider>
        <div className="flex h-full flex-col bg-background">
          {titleBar}
          <div className="flex min-h-0 flex-1">
            {sidebar}
            <main className="min-w-0 flex-1">{children}</main>
          </div>
          {bottom ? <div className="shrink-0 border-t border-border bg-surface">{bottom}</div> : null}
        </div>
      </ToastProvider>
    </TooltipProvider>
  );
}
