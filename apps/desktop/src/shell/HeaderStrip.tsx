import { useEffect, useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { Button, SidebarTrigger, cn } from "@orbit/ui";
import { insideTauri } from "../api/config.ts";
import { t } from "../i18n.ts";
import { WindowControls } from "./WindowControls.tsx";
import { GLOW_EVENT } from "./nudge.ts";

export interface HeaderStripProps {
  /** Small line above the title: profile or space. */
  trail?: string;
  /** Name of the current view. */
  title: string;
  /** Extra actions of the view (e.g. the board menu). */
  actions?: ReactNode;
  assistantOpen: boolean;
  onToggleAssistant: () => void;
  /** The bell (notices popover). */
  notices: ReactNode;
  /** Before a trade is chosen only the drag area and the window controls are useful. */
  minimal?: boolean;
}

/**
 * The one strip on top of the content (T42 Q3/Q17): fold the sidebar · name of the view … the
 * view's actions · assistant · bell · window controls. No back / forward / home / search. The
 * empty parts drag the window.
 */
export function HeaderStrip({ trail, title, actions, assistantOpen, onToggleAssistant, notices, minimal = false }: HeaderStripProps) {
  const drag = insideTauri() ? { "data-tauri-drag-region": true } : {};
  // T50 Q29: the assistant button glows for a moment when a manual action is offered to it.
  const [glow, setGlow] = useState(false);
  useEffect(() => {
    let timer: number | undefined;
    const on = () => {
      setGlow(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setGlow(false), 6000);
    };
    window.addEventListener(GLOW_EVENT, on);
    return () => {
      window.removeEventListener(GLOW_EVENT, on);
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <header className="flex h-12 shrink-0 select-none items-stretch border-b border-border" data-testid="topbar" {...drag}>
      <div className="flex min-w-0 flex-1 items-center gap-2 pl-3" {...drag}>
        {minimal ? null : (
          <>
            <SidebarTrigger aria-label={t("nav.collapse")} className="text-muted-foreground" />
            <span className="h-4 w-px bg-border" aria-hidden />
            <div className="flex min-w-0 items-baseline gap-2 pl-1" {...drag}>
              {trail ? <span className="hidden truncate text-[13px] text-muted-foreground sm:inline" {...drag}>{trail}</span> : null}
              {trail ? <span className="hidden text-[13px] text-faint-foreground sm:inline" aria-hidden>/</span> : null}
              <span className="truncate text-[13px] font-medium text-foreground" data-testid="view-title" {...drag}>{title}</span>
            </div>
          </>
        )}
      </div>
      <div className="flex items-center gap-1 pr-1">
        {minimal ? null : (
          <>
            {actions}
            <Button
              variant={assistantOpen ? "secondary" : "ghost"}
              size="sm"
              onClick={onToggleAssistant}
              aria-pressed={assistantOpen}
              aria-label={assistantOpen ? t("assistant.close") : t("assistant.open")}
              className={cn("gap-1.5 text-[13px]", !assistantOpen && !glow && "text-muted-foreground", glow && "assistant-glow text-foreground")}
              data-testid="assistant-toggle"
            >
              <Sparkles />
              <span className="hidden md:inline">{t("assistant.open")}</span>
            </Button>
            {notices}
          </>
        )}
      </div>
      <WindowControls />
    </header>
  );
}
