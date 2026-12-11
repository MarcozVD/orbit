import type { ReactNode } from "react";
import { AlertTriangle, Inbox, RefreshCw, WifiOff } from "lucide-react";
import { Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Skeleton } from "@orbit/ui";
import { t } from "../i18n.ts";

export function LoadingBlock({ label = t("state.loading") }: { label?: string }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-20" />
      ))}
    </div>
  );
}

export function ErrorBlock({ offline, onRetry }: { offline: boolean; onRetry: () => void }) {
  const Icon = offline ? WifiOff : AlertTriangle;
  return (
    <Empty role="alert">
      <EmptyHeader>
        <EmptyMedia variant="icon" className="bg-danger-soft text-danger">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{offline ? t("state.offline.title") : t("state.error.title")}</EmptyTitle>
        <EmptyDescription>{offline ? t("state.offline.body") : t("state.error.title")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw /> {t("state.retry")}
        </Button>
      </EmptyContent>
    </Empty>
  );
}

export function EmptyBlock({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <Empty className="items-start rounded-none border-0 p-3 text-left">
      <div className="flex items-start gap-3">
        <EmptyMedia variant="icon" className="mb-0 bg-brand-soft text-brand">
          <Inbox />
        </EmptyMedia>
        <EmptyHeader className="max-w-none items-start gap-0.5">
          <EmptyTitle className="text-[13px]">{title}</EmptyTitle>
          <EmptyDescription className="text-xs">{body}</EmptyDescription>
          {action ? <div className="mt-2">{action}</div> : null}
        </EmptyHeader>
      </div>
    </Empty>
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
