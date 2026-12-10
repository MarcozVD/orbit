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
    <div role="alert" className="flex flex-col items-center gap-3 rounded-card bg-surface px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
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
    <div className="flex flex-col items-center gap-3 rounded-card bg-surface px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent">
        <Inbox className="size-6" />
      </span>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{body}</p>
      {action}
    </div>
  );
}

export function ViewHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** The three non-happy states every view shares (L8.1). Returns `null` when the view can render. */
export function gate(phase: "loading" | "ready" | "error", offline: boolean, retry: () => void): ReactNode {
  if (phase === "loading") return <LoadingBlock />;
  if (phase === "error") return <ErrorBlock offline={offline} onRetry={retry} />;
  return null;
}
