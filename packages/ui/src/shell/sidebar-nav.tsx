import { useState, type ElementType } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "../components/dropdown-menu";
import { cn } from "../lib/utils";

/**
 * Orbit's own left navigation: a profile switcher on top, groups of entries (each can fold open to
 * its children), badges, and tools at the bottom. Written for Orbit; it takes no third-party code.
 */

export interface NavItemData {
  id: string;
  title: string;
  icon?: ElementType;
  badge?: number | string;
  /** Nested entries; the row gets a fold arrow. */
  children?: NavItemData[];
  /** With children: clicking the title also opens the entry itself (the arrow only folds). */
  selectable?: boolean;
}

export interface NavGroupData {
  heading?: string;
  items: NavItemData[];
}

export interface WorkspaceOption {
  id: string;
  name: string;
  disabled?: boolean;
  hint?: string;
}

export interface WorkspaceData {
  /** Active profile. */
  name: string;
  subtitle: string;
  options: WorkspaceOption[];
  onSelect: (id: string) => void;
  /** Extra row at the end of the menu (e.g. "choose a trade again"). */
  footer?: { label: string; onClick: () => void };
}

const ROW = "flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-control px-2.5 py-1.5 text-left text-[13px] transition-colors";

function Badge({ value }: { value: number | string }) {
  return <span className="rounded-field bg-accent-soft px-1.5 text-[11px] font-medium text-accent">{value}</span>;
}

function contains(item: NavItemData, id: string): boolean {
  return item.id === id || (item.children ?? []).some((c) => contains(c, id));
}

function Entry({ item, activeId, onSelect, depth }: { item: NavItemData; activeId: string; onSelect: (id: string) => void; depth: number }) {
  const kids = item.children;
  const [open, setOpen] = useState(() => (kids ? contains(item, activeId) : false));
  const active = activeId === item.id;
  const Icon = item.icon;

  const label = (
    <>
      {Icon ? <Icon className="size-4 shrink-0" strokeWidth={1.5} /> : null}
      <span className="min-w-0 flex-1 truncate">{item.title}</span>
      {item.badge ? <Badge value={item.badge} /> : null}
    </>
  );
  const tone = active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground";

  return (
    <li>
      <div className="flex items-center" style={{ paddingLeft: depth * 12 }}>
        {kids && !item.selectable ? (
          <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={cn(ROW, tone)}>
            {label}
            <ChevronRight className={cn("size-3.5 shrink-0 transition-transform motion-reduce:transition-none", open && "rotate-90")} />
          </button>
        ) : (
          <>
            <button
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => {
                onSelect(item.id);
                if (kids) setOpen(true);
              }}
              className={cn(ROW, tone)}
            >
              {label}
            </button>
            {kids ? (
              <button type="button" aria-label={`${open ? "Plegar" : "Desplegar"} ${item.title}`} aria-expanded={open} onClick={() => setOpen((v) => !v)} className="ml-0.5 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-control text-muted-foreground hover:bg-muted">
                <ChevronRight className={cn("size-3.5 transition-transform motion-reduce:transition-none", open && "rotate-90")} />
              </button>
            ) : null}
          </>
        )}
      </div>
      {kids && open ? (
        <ul className="ml-[18px] mt-0.5 flex flex-col gap-0.5 border-l border-border pl-1">
          {kids.map((c) => (
            <Entry key={c.id} item={c} activeId={activeId} onSelect={onSelect} depth={0} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function ProfileSwitcher({ workspace }: { workspace: WorkspaceData }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`Perfil activo: ${workspace.name}. Cambiar perfil`} className="mb-3 flex w-full cursor-pointer items-center gap-2.5 rounded-card border border-border bg-surface-2 p-2 text-left hover:bg-muted data-[state=open]:bg-muted">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-foreground text-[13px] font-semibold text-background">{workspace.name.charAt(0)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium leading-tight">{workspace.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{workspace.subtitle}</span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[236px]">
        <DropdownMenuLabel>CAMBIAR PERFIL</DropdownMenuLabel>
        {workspace.options.map((o) => (
          <DropdownMenuItem key={o.id} disabled={o.disabled} onSelect={() => workspace.onSelect(o.id)}>
            <span className="flex-1">{o.name}</span>
            {o.hint ? <span className="text-xs text-muted-foreground">{o.hint}</span> : null}
            {o.name === workspace.name ? <Check /> : null}
          </DropdownMenuItem>
        ))}
        {workspace.footer ? <DropdownMenuItem onSelect={workspace.footer.onClick}>{workspace.footer.label}</DropdownMenuItem> : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SidebarNav({ groups, bottomItems, activeId, onSelect, workspace, className }: { groups: NavGroupData[]; bottomItems: NavItemData[]; activeId: string; onSelect: (id: string) => void; workspace: WorkspaceData; className?: string }) {
  return (
    <nav aria-label="Principal" className={cn("flex h-full w-[260px] flex-col border-r border-border bg-surface p-3", className)}>
      <ProfileSwitcher workspace={workspace} />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
        {groups.map((g, i) => (
          <div key={g.heading ?? `g${i}`}>
            {g.heading ? <div className="label-mono mb-1 px-2.5">{g.heading}</div> : null}
            <ul className="flex flex-col gap-0.5">
              {g.items.map((it) => (
                <Entry key={it.id} item={it} activeId={activeId} onSelect={onSelect} depth={0} />
              ))}
            </ul>
          </div>
        ))}
      </div>
      <ul className="mt-2 flex flex-col gap-0.5 border-t border-border pt-2">
        {bottomItems.map((it) => (
          <Entry key={it.id} item={it} activeId={activeId} onSelect={onSelect} depth={0} />
        ))}
      </ul>
    </nav>
  );
}
