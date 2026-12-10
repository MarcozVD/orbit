import type { CSSProperties, ReactNode } from "react";
import { TooltipProvider } from "../components/tooltip";
import { ToastProvider } from "../components/toast";

/**
 * Marco de la app: fondo gris-azulado, sidebar redondeado y el contenido principal dentro de una
 * tarjeta grande (superficie blanca / grafito, radio 20 px). Dentro de la tarjeta las tarjetas
 * internas usan `surface-2` para separarse por color. `topBar` queda fuera de la tarjeta.
 */
export function AppShell({ sidebar, topBar, children }: { sidebar: ReactNode; topBar?: ReactNode; children: ReactNode }) {
  return (
    <TooltipProvider>
      <ToastProvider>
        <div className="flex h-full gap-3 bg-background p-3">
          {sidebar}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {topBar}
            <main
              className="min-h-0 flex-1 overflow-hidden rounded-frame bg-surface"
              style={{ "--page": "var(--surface)" } as CSSProperties}
            >
              <div
                className="h-full overflow-y-auto p-6"
                style={{ "--surface": "var(--surface-2)", "--surface-2": "var(--muted)" } as CSSProperties}
              >
                {children}
              </div>
            </main>
          </div>
        </div>
      </ToastProvider>
    </TooltipProvider>
  );
}
