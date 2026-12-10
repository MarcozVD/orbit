import type { ReactNode } from "react";
import { TooltipProvider } from "../components/tooltip";
import { ToastProvider } from "../components/toast";

/** Marco de la app: fondo gris-azulado con el sidebar redondeado y el contenido dentro. */
export function AppShell({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  return (
    <TooltipProvider>
      <ToastProvider>
        <div className="flex h-full gap-3 bg-background p-3">
          {sidebar}
          <main className="min-w-0 flex-1 overflow-y-auto rounded-frame">{children}</main>
        </div>
      </ToastProvider>
    </TooltipProvider>
  );
}
