import {
  Bell,
  Bot,
  CalendarDays,
  CalendarRange,
  FolderKanban,
  Gavel,
  Inbox,
  KanbanSquare,
  LayoutList,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  Sparkles,
  Sun,
  Users,
  Sunrise,
  ChevronsUpDown,
  type LucideIcon,
} from "lucide-react";
import { Avatar } from "../components/avatar";
import { Tooltip } from "../components/tooltip";
import { cn } from "../lib/utils";
import type { ProfileInfo } from "../types";

export type NavKey = string;
interface NavEntry {
  key: NavKey;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

function workItems(profile: ProfileInfo): NavEntry[] {
  return [
    { key: "matters", label: profile.vocabulary.matters, icon: Gavel },
    { key: "clients", label: profile.vocabulary.clients, icon: Users },
    { key: "events", label: profile.vocabulary.events, icon: CalendarDays },
    { key: "kanban", label: "Kanban", icon: KanbanSquare },
    { key: "list", label: "Lista", icon: LayoutList },
    { key: "calendar", label: "Calendario", icon: CalendarRange },
    { key: "projects", label: "Proyectos", icon: FolderKanban },
  ];
}

const TOP: NavEntry[] = [
  { key: "today", label: "Hoy", icon: Sunrise },
  { key: "inbox", label: "Bandeja", icon: Inbox, badge: 3 },
  { key: "assistant", label: "Asistente", icon: Sparkles },
];
const CONNECTIONS: NavEntry[] = [
  { key: "gcal", label: "Calendario Google", icon: CalendarDays },
  { key: "telegram", label: "Telegram", icon: Send },
];
const AGENTS: NavEntry[] = [{ key: "agents", label: "Agentes", icon: Bot }];

export interface SidebarProps {
  profile: ProfileInfo;
  active: NavKey;
  onNavigate: (key: NavKey) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  dark: boolean;
  onToggleDark: () => void;
  notifications: number;
  onSwitchProfile: () => void;
}

export function Sidebar(p: SidebarProps) {
  const { collapsed } = p;
  const item = (e: NavEntry) => {
    const isActive = p.active === e.key;
    const Icon = e.icon;
    const btn = (
      <button
        key={e.key}
        type="button"
        onClick={() => p.onNavigate(e.key)}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "flex h-10 w-full cursor-pointer items-center gap-3 rounded-control px-3 text-sm transition-colors",
          isActive ? "bg-accent-soft font-medium text-accent" : "text-foreground/80 hover:bg-muted",
          collapsed && "justify-center px-0",
        )}
      >
        <Icon className="size-[18px] shrink-0" />
        {!collapsed && <span className="flex-1 truncate text-left">{e.label}</span>}
        {!collapsed && e.badge ? (
          <span className="rounded-full bg-accent px-1.5 text-[11px] font-medium text-accent-foreground">{e.badge}</span>
        ) : null}
      </button>
    );
    return collapsed ? (
      <Tooltip key={e.key} label={e.label}>
        {btn}
      </Tooltip>
    ) : (
      btn
    );
  };
  const group = (title: string, entries: NavEntry[]) => (
    <div className="flex flex-col gap-0.5">
      {collapsed ? <div className="mx-3 my-2 h-px bg-border" /> : <div className="label-mono px-3 pb-1 pt-4">{title}</div>}
      {entries.map(item)}
    </div>
  );
  const bottomBtn = (label: string, icon: React.ReactNode, onClick: () => void, extra?: React.ReactNode) => {
    const b = (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={cn(
          "flex h-10 w-full cursor-pointer items-center gap-3 rounded-control px-3 text-sm text-foreground/80 hover:bg-muted",
          collapsed && "justify-center px-0",
        )}
      >
        {icon}
        {!collapsed && <span className="flex-1 truncate text-left">{label}</span>}
        {!collapsed && extra}
      </button>
    );
    return collapsed ? <Tooltip label={label}>{b}</Tooltip> : b;
  };

  return (
    <aside
      className={cn(
        "flex h-full shrink-0 flex-col rounded-frame bg-surface p-3 transition-[width] duration-200",
        collapsed ? "w-[68px]" : "w-[264px]",
      )}
    >
      <div className={cn("flex items-center gap-2 px-1 pb-2 pt-1", collapsed ? "flex-col" : "justify-between")}>
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <span className="size-3.5 rounded-full border-2 border-current" />
          </div>
          {!collapsed && <span className="text-[17px] font-semibold tracking-tight">Orbit</span>}
        </div>
        <button
          type="button"
          onClick={p.onToggleCollapsed}
          aria-label={collapsed ? "Expandir menú" : "Plegar menú"}
          className="flex size-8 cursor-pointer items-center justify-center rounded-control text-muted-foreground hover:bg-muted"
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </div>

      <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto" aria-label="Principal">
        <div className="flex flex-col gap-0.5 pt-2">{TOP.map(item)}</div>
        {group("TRABAJO", workItems(p.profile))}
        {group("CONEXIONES", CONNECTIONS)}
        {group("AGENTES", AGENTS)}
      </nav>

      <div className="mt-2 flex flex-col gap-0.5 border-t border-border pt-2">
        {bottomBtn(
          "Notificaciones",
          <Bell className="size-[18px]" />,
          () => p.onNavigate("notifications"),
          p.notifications ? (
            <span className="rounded-full bg-danger-soft px-1.5 text-[11px] font-medium text-danger">{p.notifications}</span>
          ) : null,
        )}
        {bottomBtn(
          p.dark ? "Modo claro" : "Modo oscuro",
          p.dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />,
          p.onToggleDark,
        )}
        <div className="mt-1">
          <ProfileButton {...p} />
        </div>
      </div>
    </aside>
  );
}

function ProfileButton(p: SidebarProps) {
  const btn = (
    <button
      type="button"
      onClick={p.onSwitchProfile}
      aria-label={`Perfil activo: ${p.profile.trade}. Cambiar perfil`}
      className={cn(
        "flex w-full cursor-pointer items-center gap-3 rounded-card bg-surface-2 p-2 text-left transition-colors hover:bg-muted",
        p.collapsed && "justify-center p-1.5",
      )}
    >
      <Avatar name={p.profile.name} />
      {!p.collapsed && (
        <>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">{p.profile.name}</div>
            <div className="truncate text-xs text-muted-foreground">{p.profile.trade}</div>
          </div>
          <ChevronsUpDown className="size-4 text-muted-foreground" />
        </>
      )}
    </button>
  );
  return p.collapsed ? <Tooltip label={`${p.profile.trade} · cambiar perfil`}>{btn}</Tooltip> : btn;
}
