import type { ReactNode } from "react";
import { AlertTriangle, Inbox, RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@orbit/ui";
import { t } from "../i18n.ts";

export function LoadingBlock({ label = t("state.loading") }: { label?: string }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-20 animate-pulse rounded-card bg-surface" />
      ))}
    </div>
  );
}

export function ErrorBlock({ offline, onRetry }: { offline: boolean; onRetry: () => void }) {
  const Icon = offline ? WifiOff : AlertTriangle;
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-card bg-surface px-4 py-8 text-center">
      <span className="flex size-12 items-center justify-center rounded-control bg-danger-soft text-danger">
        <Icon className="size-6" />
      </span>
      <h2 className="text-lg font-semibold">{offline ? t("state.offline.title") : t("state.error.title")}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{offline ? t("state.offline.body") : t("state.error.title")}</p>
      <Button variant="outline" onClick={onRetry}>
        <RefreshCw /> {t("state.retry")}
      </Button>
    </div>
  );
}

export function EmptyBlock({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-card border border-border bg-surface p-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
        <Inbox className="size-4" />
      </span>
      <div className="min-w-0">
        <h2 className="text-[13px] font-semibold">{title}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{body}</p>
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    </div>
  );
}

/**
 * Toolbar of a module: filters and actions only. The tab already names the module, so the title is
 * kept for screen readers and not drawn again (T20).
 */
export function ViewHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className={subtitle || actions ? "mb-2 flex flex-wrap items-center justify-between gap-2" : undefined}>
      <h2 className="sr-only">{title}</h2>
      {subtitle ? <p className="text-xs text-muted-foreground">{subtitle}</p> : <span />}
      {actions ? <div className="flex items-center gap-1.5">{actions}</div> : null}
    </header>
  );
}

/** The three non-happy states every view shares (L8.1). Returns `null` when the view can render. */
export function gate(phase: "loading" | "ready" | "error", offline: boolean, retry: () => void): ReactNode {
  if (phase === "loading") return <LoadingBlock />;
  if (phase === "error") return <ErrorBlock offline={offline} onRetry={retry} />;
  return null;
}
