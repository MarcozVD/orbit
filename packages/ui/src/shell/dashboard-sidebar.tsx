import React, { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

/**
 * Dashboard Sidebar from 21st.dev (arunjdass), kept in its original structure: workspace switcher on
 * top, nav groups with optional children, shortcut and badge, and bottom items. See `CREDITS.md`.
 * Adapted to Orbit: the mock data became props, the switcher lists the profiles ("workspaces"),
 * and the corner radii follow D37.
 */

export type NavItemData = {
  id: string;
  title: string;
  icon: React.ElementType;
  badge?: number | string;
  shortcut?: string;
  children?: NavItemData[];
};

export type NavGroupData = {
  heading?: string;
  items: NavItemData[];
};

export type WorkspaceOption = { id: string; name: string; disabled?: boolean; hint?: string };

export type WorkspaceData = {
  /** Current one (the active profile). */
  name: string;
  /** Line under the name, where the reference says "Pro Plan". */
  subtitle: string;
  options: WorkspaceOption[];
  onSelect: (id: string) => void;
  /** Last row of the menu, where the reference says "Create Workspace". */
  footer?: { label: string; onClick: () => void };
};

function WorkspaceSwitcher({ workspace }: { workspace: WorkspaceData }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`Perfil activo: ${workspace.name}. Cambiar perfil`}
        onClick={() => setIsOpen(!isOpen)}
        className="group mb-4 flex w-full cursor-pointer select-none items-center justify-between rounded-control px-2 py-2 text-left transition-colors hover:bg-black/5 dark:hover:bg-white/5"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-primary text-[13px] font-semibold text-primary-foreground">
            {workspace.name.charAt(0)}
          </div>
          <div className="flex flex-col overflow-hidden">
            <span className="mb-1 max-w-[120px] truncate text-[13px] font-medium leading-none text-foreground">{workspace.name}</span>
            <span className="text-[11px] leading-none text-muted-foreground">{workspace.subtitle}</span>
          </div>
        </div>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-colors group-hover:text-foreground/70" strokeWidth={1.5} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div role="menu" className="absolute left-0 top-[52px] z-50 flex w-full flex-col gap-0.5 rounded-control border border-border/50 bg-card py-1">
            {workspace.options.map((ws) => (
              <button
                type="button"
                role="menuitem"
                key={ws.id}
                disabled={ws.disabled}
                onClick={() => {
                  workspace.onSelect(ws.id);
                  setIsOpen(false);
                }}
                className={`mx-1 flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-left text-[13px] transition-colors disabled:cursor-default disabled:opacity-60 ${
                  workspace.name === ws.name ? "bg-primary/10 font-medium text-primary" : "text-foreground/80 hover:bg-black/5 dark:hover:bg-white/5"
                }`}
              >
                <span>{ws.name}</span>
                {ws.hint ? <span className="text-xs text-muted-foreground">{ws.hint}</span> : null}
              </button>
            ))}
            {workspace.footer ? (
              <>
                <div className="mx-2 my-1 h-px bg-border/50" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    workspace.footer?.onClick();
                    setIsOpen(false);
                  }}
                  className="mx-1 flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-left text-[13px] text-muted-foreground transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <span className="mb-0.5 text-[16px] leading-none">+</span> {workspace.footer.label}
                </button>
              </>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

function NavItem({ item, activeId, onSelect, level = 0 }: { item: NavItemData; activeId: string; onSelect: (id: string) => void; level?: number }) {
  const isActive = activeId === item.id;
  const hasChildren = !!item.children;
  const [isOpen, setIsOpen] = useState(false);

  const handleClick = () => {
    if (hasChildren) {
      setIsOpen(!isOpen);
    } else {
      onSelect(item.id);
    }
  };

  return (
    <div className="flex w-full flex-col">
      <button
        type="button"
        aria-current={isActive ? "page" : undefined}
        aria-expanded={hasChildren ? isOpen : undefined}
        className={`group flex w-full cursor-pointer select-none items-center justify-between rounded-control px-2.5 py-[7px] text-left transition-all duration-200
          ${isActive ? "bg-black/5 font-medium text-foreground dark:bg-white/10" : "text-muted-foreground hover:bg-black/5 hover:text-foreground/90 dark:hover:bg-white/5"}
        `}
        style={{ paddingLeft: `${level * 12 + 10}px` }}
        onClick={handleClick}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <item.icon className={`h-[16px] w-[16px] shrink-0 transition-colors ${isActive ? "text-foreground" : "text-muted-foreground/70 group-hover:text-foreground/70"}`} strokeWidth={1.5} />
          <span className="truncate text-[13px] tracking-wide">{item.title}</span>
        </div>

        <div className="flex items-center gap-2">
          {item.shortcut && (
            <kbd className="hidden h-5 items-center justify-center rounded-[4px] border border-border/50 bg-background/50 px-1.5 font-mono text-[10px] font-medium text-muted-foreground/60 group-hover:inline-flex">
              {item.shortcut}
            </kbd>
          )}
          {item.badge ? (
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-[6px] bg-primary/10 px-1.5 text-[10px] font-medium text-primary">{item.badge}</span>
          ) : null}
          {hasChildren && <ChevronRight className={`h-3.5 w-3.5 text-muted-foreground/50 transition-transform duration-200 motion-reduce:transition-none ${isOpen ? "rotate-90" : ""}`} strokeWidth={2} />}
        </div>
      </button>

      {hasChildren && (
        <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out motion-reduce:transition-none ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
          <div className="relative mt-0.5 flex min-h-0 flex-col gap-0.5 overflow-hidden" inert={!isOpen}>
            <div className="absolute bottom-0 top-0 border-l border-black/5 dark:border-white/5" style={{ left: `${level * 12 + 17.5}px` }} />
            {item.children!.map((child) => (
              <NavItem key={child.id} item={child} activeId={activeId} onSelect={onSelect} level={level + 1} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function SidebarNav({
  className = "",
  groups,
  bottomItems,
  activeId,
  onSelect,
  workspace,
}: {
  className?: string;
  groups: NavGroupData[];
  bottomItems: NavItemData[];
  activeId: string;
  onSelect: (id: string) => void;
  workspace: WorkspaceData;
}) {
  return (
    <nav aria-label="Principal" className={`flex h-full w-[260px] flex-col border-r border-border/50 bg-card/50 p-3 font-sans ${className}`}>
      <WorkspaceSwitcher workspace={workspace} />

      <div className="mt-2 flex flex-1 flex-col gap-4 overflow-y-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {groups.map((group, idx) => (
          <div key={idx} className="flex flex-col gap-0.5">
            {group.heading && <span className="mb-1 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/50">{group.heading}</span>}
            {group.items.map((item) => (
              <NavItem key={item.id} item={item} activeId={activeId} onSelect={onSelect} />
            ))}
          </div>
        ))}
      </div>

      <div className="mt-auto flex flex-col gap-0.5 border-t border-border/50 pt-4">
        {bottomItems.map((item) => (
          <NavItem key={item.id} item={item} activeId={activeId} onSelect={onSelect} />
        ))}
      </div>
    </nav>
  );
}
