import { Bot, Check, ChevronsUpDown, Inbox, LayoutDashboard, Moon, PanelLeftClose, PanelLeftOpen, Plus, RotateCcw, Sun, Sunrise, type LucideIcon } from "lucide-react";
import { Avatar } from "../components/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "../components/dropdown-menu";
import { Tooltip } from "../components/tooltip";
import { cn } from "../lib/utils";

export interface SidebarProfile {
  id: string;
  name: string;
  available: boolean;
}

export interface CatalogEntry {
  key: string;
  label: string;
}

/** Icons the app can ask for by name; the sidebar owns the look, the app owns the meaning. */
const ICONS: Record<string, LucideIcon> = { today: Sunrise, inbox: Inbox, board: LayoutDashboard, agents: Bot };

export interface SidebarEntry {
  key: string;
  label: string;
  icon: keyof typeof ICONS;
  badge?: number;
  active?: boolean;
}

export interface SidebarSection {
  /** Small caps heading (TABLEROS, AGENTES…); omitted for the top group. */
  title?: string;
  entries: SidebarEntry[];
}

export interface SidebarProps {
  sections: SidebarSection[];
  onNavigate: (key: string) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  /** Modules the person can add to the board ("+ módulo"). */
  catalog: CatalogEntry[];
  onAddModule: (key: string) => void;
  onResetBoard: () => void;
  profile: SidebarProfile;
  profiles: SidebarProfile[];
  onSelectProfile: (id: string) => void;
  /** Opens the onboarding again to pick another trade. */
  onChooseTrade?: () => void;
  chooseTradeLabel?: string;
  dark: boolean;
  onToggleDark: () => void;
}

const ITEM =
  "flex h-9 w-full cursor-pointer items-center gap-3 rounded-control px-2.5 text-[13px] text-foreground/80 transition-colors hover:bg-muted data-[state=open]:bg-muted";

/**
 * Left navigation (D37): trade selector on top, entries grouped in sections, tools and profile at
 * the bottom. Folds to icons; the folded state is the old thin rail.
 */
export function Sidebar(p: SidebarProps) {
  const { collapsed } = p;

  const entry = (e: SidebarEntry) => {
    const Icon = ICONS[e.icon] ?? LayoutDashboard;
    const btn = (
      <button
        key={e.key}
        type="button"
        onClick={() => p.onNavigate(e.key)}
        aria-current={e.active ? "page" : undefined}
        className={cn(ITEM, e.active && "bg-accent-soft font-medium text-accent hover:bg-accent-soft", collapsed && "justify-center px-0")}
      >
        <Icon className="size-[18px] shrink-0" />
        {!collapsed && <span className="min-w-0 flex-1 truncate text-left">{e.label}</span>}
        {!collapsed && e.badge ? <span className="rounded-field bg-accent px-1.5 text-[11px] font-medium text-accent-foreground">{e.badge}</span> : null}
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

  const tool = (label: string, icon: React.ReactNode, onClick: () => void) => {
    const b = (
      <button type="button" aria-label={label} onClick={onClick} className={cn(ITEM, collapsed && "justify-center px-0")}>
        {icon}
        {!collapsed && <span className="min-w-0 flex-1 truncate text-left">{label}</span>}
      </button>
    );
    return collapsed ? <Tooltip label={label}>{b}</Tooltip> : b;
  };

  const profileTrigger = (
    <button
      type="button"
      aria-label={`Perfil activo: ${p.profile.name}. Cambiar perfil`}
      className={cn("flex w-full cursor-pointer items-center gap-2.5 rounded-card border border-border bg-surface-2 p-2 text-left hover:bg-muted data-[state=open]:bg-muted", collapsed && "justify-center border-transparent bg-transparent p-1")}
    >
      <Avatar name={p.profile.name} />
      {!collapsed && (
        <>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium">{p.profile.name}</span>
            <span className="block truncate text-xs text-muted-foreground">Perfil activo</span>
          </span>
          <ChevronsUpDown className="size-4 text-muted-foreground" />
        </>
      )}
    </button>
  );

  return (
    <aside className={cn("flex shrink-0 flex-col border-r border-border bg-surface p-2 transition-[width] duration-200", collapsed ? "w-14" : "w-[232px]")} aria-label="Orbit">
      <div className={cn("mb-2 flex items-center gap-2", collapsed ? "flex-col" : "justify-between pl-1")}>
        <div className="flex items-center gap-2" aria-hidden>
          <div className="flex size-8 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <span className="size-3 rounded-full border-2 border-current" />
          </div>
          {!collapsed && <span className="text-[15px] font-semibold tracking-tight">Orbit</span>}
        </div>
        <button type="button" onClick={p.onToggleCollapsed} aria-label={collapsed ? "Expandir menú" : "Plegar menú"} className="flex size-8 cursor-pointer items-center justify-center rounded-control text-muted-foreground hover:bg-muted">
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>{collapsed ? <Tooltip label={`Perfil: ${p.profile.name}`}>{profileTrigger}</Tooltip> : profileTrigger}</DropdownMenuTrigger>
        <DropdownMenuContent side={collapsed ? "right" : "bottom"} align="start">
          <DropdownMenuLabel>CAMBIAR PERFIL</DropdownMenuLabel>
          {p.profiles.map((pr) => (
            <DropdownMenuItem key={pr.id} disabled={!pr.available} onSelect={() => p.onSelectProfile(pr.id)} className={cn(!pr.available && "opacity-60")}>
              <span className="flex-1">{pr.name}</span>
              {!pr.available && <span className="text-xs text-muted-foreground">Próximamente</span>}
              {pr.id === p.profile.id && <Check />}
            </DropdownMenuItem>
          ))}
          {p.onChooseTrade ? <DropdownMenuItem onSelect={p.onChooseTrade}>{p.chooseTradeLabel ?? "Elegir oficio de nuevo…"}</DropdownMenuItem> : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <nav className="mt-3 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto" aria-label="Principal">
        {p.sections.map((s, i) => (
          <div key={s.title ?? `top-${i}`} className="flex flex-col gap-0.5">
            {s.title ? collapsed ? <div className="mx-2 my-2 h-px bg-border" /> : <div className="label-mono px-2.5 pb-1 pt-4">{s.title}</div> : null}
            {s.entries.map(entry)}
          </div>
        ))}
      </nav>

      <div className="mt-2 flex flex-col gap-0.5 border-t border-border pt-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            {collapsed ? (
              <Tooltip label="Agregar módulo">
                <button type="button" aria-label="Agregar módulo" className={cn(ITEM, "justify-center px-0")}>
                  <Plus className="size-[18px]" />
                </button>
              </Tooltip>
            ) : (
              <button type="button" aria-label="Agregar módulo" className={ITEM}>
                <Plus className="size-[18px] shrink-0" />
                <span className="flex-1 truncate text-left">Agregar módulo</span>
              </button>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="end">
            <DropdownMenuLabel>AGREGAR MÓDULO</DropdownMenuLabel>
            {p.catalog.map((c) => (
              <DropdownMenuItem key={c.key} onSelect={() => p.onAddModule(c.key)}>
                {c.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {tool("Restablecer tablero", <RotateCcw className="size-4 shrink-0" />, p.onResetBoard)}
        {tool(p.dark ? "Modo claro" : "Modo oscuro", p.dark ? <Sun className="size-[18px] shrink-0" /> : <Moon className="size-[18px] shrink-0" />, p.onToggleDark)}
      </div>
    </aside>
  );
}
