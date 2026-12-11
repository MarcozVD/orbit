import { useState, type ElementType } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/ui/dropdown-menu";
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
  /** A coloured dot instead of the icon (folders and projects of the reference). */
  dot?: "accent" | "warn" | "ok" | "danger" | "muted";
}

const DOT_CLASS = { accent: "bg-brand", warn: "bg-warn", ok: "bg-ok", danger: "bg-danger", muted: "bg-muted-foreground" } as const;

/** A card at the foot of the bar (the plan, in the reference): title, text and one action. */
export interface NavFooterCard {
  title: string;
  body: string;
  action: string;
  onAction: () => void;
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

const ROW = "flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-control border border-transparent px-2.5 py-1.5 text-left text-[13px] transition-colors";

function Badge({ value }: { value: number | string }) {
  return <span className="rounded-field bg-brand-soft px-1.5 text-[11px] font-medium text-brand">{value}</span>;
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
      {item.dot ? <span className={cn("ml-1 size-2.5 shrink-0 rounded-[3px]", DOT_CLASS[item.dot])} aria-hidden /> : Icon ? <Icon className="size-4 shrink-0" strokeWidth={1.5} /> : null}
      <span className="min-w-0 flex-1 truncate">{item.title}</span>
      {item.badge ? <Badge value={item.badge} /> : null}
    </>
  );
  const tone = active ? "border border-border bg-surface-2 font-medium text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground";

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
      <DropdownMenuTrigger render={<button type="button" aria-label={`Perfil activo: ${workspace.name}. Cambiar perfil`} className="mb-3 flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-surface-2 p-2 text-left outline-none hover:bg-muted aria-expanded:bg-muted" />}>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-foreground text-[13px] font-semibold text-background">{workspace.name.charAt(0)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium leading-tight">{workspace.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{workspace.subtitle}</span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[236px]">
        <DropdownMenuGroup>
          <DropdownMenuLabel>CAMBIAR PERFIL</DropdownMenuLabel>
          {workspace.options.map((o) => (
            <DropdownMenuItem key={o.id} disabled={o.disabled} onClick={() => workspace.onSelect(o.id)}>
              <span className="flex-1">{o.name}</span>
              {o.hint ? <span className="text-xs text-muted-foreground">{o.hint}</span> : null}
              {o.name === workspace.name ? <Check /> : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        {workspace.footer ? <DropdownMenuItem onClick={workspace.footer.onClick}>{workspace.footer.label}</DropdownMenuItem> : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SidebarNav({ groups, bottomItems, activeId, onSelect, workspace, footerCard, className }: { groups: NavGroupData[]; bottomItems: NavItemData[]; activeId: string; onSelect: (id: string) => void; workspace: WorkspaceData; footerCard?: NavFooterCard; className?: string }) {
  return (
    <nav aria-label="Principal" className={cn("flex h-full w-[260px] flex-col border-r border-border bg-surface p-3", className)}>
      <ProfileSwitcher workspace={workspace} />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
        {groups.map((g, i) => (
          <div key={g.heading ?? `g${i}`} className={i > 0 ? "border-t border-border pt-3" : undefined}>
            {g.heading ? <div className="label-mono mb-1 px-2.5">{g.heading}</div> : null}
            <ul className="flex flex-col gap-0.5">
              {g.items.map((it) => (
                <Entry key={it.id} item={it} activeId={activeId} onSelect={onSelect} depth={0} />
              ))}
            </ul>
          </div>
        ))}
      </div>
      {footerCard ? (
        <div className="mb-2 mt-2 rounded-card border border-border bg-background p-3">
          <p className="text-[13px] font-semibold">{footerCard.title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{footerCard.body}</p>
          <button type="button" onClick={footerCard.onAction} className="mt-2.5 h-8 w-full cursor-pointer rounded-control border border-border bg-surface text-[13px] font-medium transition-colors hover:border-brand">
            {footerCard.action}
          </button>
        </div>
      ) : null}
      <ul className="mt-2 flex flex-col gap-0.5 border-t border-border pt-2">
        {bottomItems.map((it) => (
          <Entry key={it.id} item={it} activeId={activeId} onSelect={onSelect} depth={0} />
        ))}
      </ul>
    </nav>
  );
}
