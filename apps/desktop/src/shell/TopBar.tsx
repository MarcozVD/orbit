import { ArrowLeft, ArrowRight, Home, PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import type { ReactNode } from "react";
import { insideTauri } from "../api/config.ts";
import { t } from "../i18n.ts";
import { NoticesPopover } from "./NoticesPopover.tsx";
import { WindowControls } from "./WindowControls.tsx";

const round = "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent";

export interface TopBarProps {
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onHome: () => void;
  onSearch: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  /** Before a trade is chosen only the drag area and the window controls are useful. */
  minimal?: boolean;
  /** The bell: T35's approvals popover replaces the simple notices list when mounted. */
  notices?: ReactNode;
}

/**
 * The only bar on top (D56, like R-spotify-barra): back / forward / home on the left, search in the
 * middle, notices and the window controls on the right. The empty parts drag the window.
 */
export function TopBar({ canBack, canForward, onBack, onForward, onHome, onSearch, sidebarCollapsed, onToggleSidebar, minimal = false, notices }: TopBarProps) {
  const drag = insideTauri() ? { "data-tauri-drag-region": true } : {};
  return (
    <header className="flex h-12 shrink-0 select-none items-stretch border-b border-border bg-background" data-testid="topbar">
      <div className="flex items-center gap-1 pl-3" {...drag}>
        {minimal ? null : (
          <>
            <button type="button" className={round} aria-label={sidebarCollapsed ? t("nav.expand") : t("nav.collapse")} onClick={onToggleSidebar}>
              {sidebarCollapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </button>
            <button type="button" className={round} aria-label={t("top.back")} disabled={!canBack} onClick={onBack}>
              <ArrowLeft className="size-4" />
            </button>
            <button type="button" className={round} aria-label={t("top.forward")} disabled={!canForward} onClick={onForward}>
              <ArrowRight className="size-4" />
            </button>
            <button type="button" className={`${round} bg-muted text-foreground`} aria-label={t("top.home")} onClick={onHome}>
              <Home className="size-4" />
            </button>
          </>
        )}
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-center px-3" {...drag}>
        {minimal ? null : (
          <button type="button" onClick={onSearch} className="flex h-9 w-full max-w-xl cursor-pointer items-center gap-2 rounded-card border border-border bg-surface px-3 text-left text-sm text-muted-foreground transition-colors hover:border-accent" aria-label={t("palette.title")}>
            <Search className="size-4 shrink-0" strokeWidth={1.75} />
            <span className="min-w-0 flex-1 truncate">{t("top.search")}</span>
            <kbd className="rounded-field border border-border px-1.5 font-mono text-[11px]">{t("top.searchHint")}</kbd>
          </button>
        )}
      </div>
      <div className="flex items-stretch gap-1" {...drag}>
        <div className="flex items-center pr-1">{minimal ? null : (notices ?? <NoticesPopover />)}</div>
        <WindowControls />
      </div>
    </header>
  );
}
