import { useState, type ElementType } from "react";
import { CustomSpaces } from "./CustomSpaces.tsx";
import {
  Bot, CalendarDays, Check, ChevronDown, ChevronRight, ChevronsUpDown, ChevronUp, CreditCard, FolderKanban, House, Inbox, Moon, Plus,
  Search, Settings, Sun, Sunrise, User, Workflow, X,
} from "lucide-react";
import type { Item, Profile, Project, Space } from "@orbit/shared";
import {
  Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DropdownMenu, DropdownMenuContent, DropdownMenuGroup,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, Sidebar, SidebarContent, SidebarFooter, SidebarGroup,
  SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuAction, SidebarMenuBadge, SidebarMenuButton,
  SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarRail, cn, useSidebar,
} from "@orbit/ui";
import { t } from "../i18n.ts";
import { daysBetween, dueLabel, isoDay } from "../lib/dates.ts";
import { MENU_CATALOG, type MenuView } from "../lib/menu.ts";

export const VIEW_ICONS: Record<MenuView, ElementType> = {
  home: House,
  today: Sunrise,
  inbox: Inbox,
  calendar: CalendarDays,
  workflows: Workflow,
  agents: Bot,
};

/** Dot colour of the n-th space: muted hues tuned per theme (`--space-1..6`). */
export const SPACE_DOT = ["bg-space-1", "bg-space-2", "bg-space-3", "bg-space-4", "bg-space-5", "bg-space-6"] as const;

export interface AppSidebarProps {
  profile: Profile | null;
  profiles: Profile[];
  menu: MenuView[];
  spaces: Space[];
  projects: Project[];
  items: Item[];
  active: string;
  dark: boolean;
  inboxCount: number;
  onGo: (section: string) => void;
  onSearch: () => void;
  onChooseProfile: (id: string) => void;
  onChooseTrade: () => void;
  onNewProject: (spaceId: string) => void;
  onToggleTheme: () => void;
  onMenuChange: (views: MenuView[]) => void;
}

function ProfileSwitcher({ profile, profiles, onChooseProfile, onChooseTrade }: Pick<AppSidebarProps, "profile" | "profiles" | "onChooseProfile" | "onChooseTrade">) {
  const name = profile?.name ?? "Orbit";
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton size="lg" className="border border-sidebar-border bg-surface relief data-popup-open:bg-muted" aria-label={`${t("nav.activeProfile")}: ${name}`} />
            }
          >
            <span className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-control bg-foreground text-[13px] font-semibold text-background">{name.charAt(0)}</span>
            <span className="grid min-w-0 flex-1 text-left leading-tight">
              <span className="truncate text-[13px] font-medium">{name}</span>
              <span className="truncate text-xs text-muted-foreground">{t("nav.activeProfile")}</span>
            </span>
            <ChevronsUpDown className="ml-auto size-4 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Cambiar perfil</DropdownMenuLabel>
              {profiles.map((p) => (
                <DropdownMenuItem key={p.id} disabled={!p.available} onClick={() => onChooseProfile(p.id)}>
                  <span className="flex-1">{p.name}</span>
                  {p.available ? null : <span className="text-xs text-muted-foreground">{t("nav.soon")}</span>}
                  {p.id === profile?.id ? <Check /> : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onChooseTrade}>{t("profile.choose")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/** The "Añadir vista" catalogue: switch views on and off and order them, saved per profile. */
function MenuEditor({ open, onOpenChange, menu, onMenuChange }: { open: boolean; onOpenChange: (open: boolean) => void; menu: MenuView[]; onMenuChange: (views: MenuView[]) => void }) {
  const shown = [...menu, ...MENU_CATALOG.filter((v) => !menu.includes(v))];
  const move = (view: MenuView, delta: -1 | 1) => {
    const i = menu.indexOf(view);
    const j = i + delta;
    if (i <= 0 || j <= 0 || j >= menu.length) return;
    const next = [...menu];
    [next[i], next[j]] = [next[j] as MenuView, next[i] as MenuView];
    onMenuChange(next);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("nav.addView.title")}</DialogTitle>
          <DialogDescription>{t("nav.addView.body")}</DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-1">
          {shown.map((view) => {
            const Icon = VIEW_ICONS[view];
            const on = menu.includes(view);
            const index = menu.indexOf(view);
            return (
              <li key={view} className={cn("flex items-center gap-3 rounded-control border border-transparent px-2.5 py-2 transition-colors", on ? "border-border bg-surface relief" : "opacity-70")}>
                <Icon className="size-4 text-muted-foreground" strokeWidth={1.75} />
                <span className="flex-1 text-[13px]">{t(`section.${view}`)}</span>
                {on && view !== "home" ? (
                  <>
                    <Button variant="ghost" size="icon-xs" aria-label={`${t("nav.addView.up")} ${t(`section.${view}`)}`} disabled={index <= 1} onClick={() => move(view, -1)}>
                      <ChevronUp />
                    </Button>
                    <Button variant="ghost" size="icon-xs" aria-label={`${t("nav.addView.down")} ${t(`section.${view}`)}`} disabled={index >= menu.length - 1} onClick={() => move(view, 1)}>
                      <ChevronDown />
                    </Button>
                  </>
                ) : null}
                {view === "home" ? (
                  <span className="text-xs text-muted-foreground">Fija</span>
                ) : (
                  <Button
                    variant={on ? "ghost" : "outline"}
                    size="xs"
                    onClick={() => onMenuChange(on ? menu.filter((v) => v !== view) : [...menu, view])}
                    aria-label={on ? `Quitar ${t(`section.${view}`)}` : `Añadir ${t(`section.${view}`)}`}
                  >
                    {on ? <X /> : <Plus />}
                    {on ? "Quitar" : "Añadir"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

/** Pie card (Q18): the next thing that is due, instead of an upsell. */
function NextDeadline({ items, onGo }: { items: Item[]; onGo: (section: string) => void }) {
  const { state } = useSidebar();
  const today = isoDay(new Date());
  const next = items
    .filter((i) => i.due_date && i.status !== "done" && i.status !== "cancelled" && daysBetween(today, i.due_date) >= 0)
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))[0];
  if (state === "collapsed") return null;
  const days = next?.due_date ? daysBetween(today, next.due_date) : null;
  return (
    <div className="panel mx-0.5 p-3" data-testid="next-deadline">
      <p className="text-xs text-muted-foreground">{t("nav.next.title")}</p>
      {next?.due_date ? (
        <>
          <p className="mt-1 line-clamp-2 text-[13px] font-medium leading-snug">{next.title}</p>
          <p className={cn("mt-1 text-xs tabular-nums", days !== null && days <= 1 ? "text-danger" : days !== null && days <= 3 ? "text-warn" : "text-muted-foreground")}>{dueLabel(next.due_date, today)}</p>
          <Button variant="outline" size="sm" className="mt-2.5 w-full" onClick={() => onGo("today")}>
            {t("nav.next.open")}
          </Button>
        </>
      ) : (
        <p className="mt-1 text-[13px] text-muted-foreground">{t("nav.next.none")}</p>
      )}
    </div>
  );
}

function SpaceEntry({ space, index, projects, active, onGo, onNewProject }: { space: Space; index: number; projects: Project[]; active: string; onGo: (s: string) => void; onNewProject: (id: string) => void }) {
  const own = projects.filter((p) => p.space_id === space.id);
  const [open, setOpen] = useState(() => own.some((p) => active === `project:${p.id}`));
  const id = `space:${space.id}`;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton isActive={active === id} tooltip={space.name} onClick={() => onGo(id)}>
        <span className={cn("ml-0.5 size-3 shrink-0 rounded-[3px]", SPACE_DOT[index % SPACE_DOT.length])} aria-hidden />
        <span>{space.name}</span>
      </SidebarMenuButton>
      <SidebarMenuAction aria-label={`${t("nav.toggleSpace")} ${space.name}`} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <ChevronRight className={cn("transition-transform duration-200 motion-reduce:transition-none", open && "rotate-90")} />
      </SidebarMenuAction>
      <div className={cn("grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <div className="min-h-0 overflow-hidden" inert={!open}>
          <SidebarMenuSub>
            {own.map((p) => (
              <SidebarMenuSubItem key={p.id}>
                <SidebarMenuSubButton isActive={active === `project:${p.id}`} onClick={() => onGo(`project:${p.id}`)} render={<button type="button" />}>
                  <FolderKanban />
                  <span>{p.name}</span>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
            <SidebarMenuSubItem>
              <SidebarMenuSubButton onClick={() => onNewProject(space.id)} render={<button type="button" />} className="text-muted-foreground">
                <Plus />
                <span>{t("nav.newProject")}</span>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          </SidebarMenuSub>
        </div>
      </div>
    </SidebarMenuItem>
  );
}

/**
 * The left navigation (T42 Q5): shadcn's Sidebar, folding to icons (never hidden). Profile switcher,
 * search, the views of this profile and "Añadir vista", the spaces with their projects, the next
 * deadline and the personal entries at the foot.
 */
export function AppSidebar(props: AppSidebarProps) {
  const { menu, spaces, projects, items, active, dark, inboxCount, onGo, onSearch, onNewProject, onToggleTheme, onMenuChange } = props;
  const [editing, setEditing] = useState(false);
  const ordered = [...spaces].sort((a, b) => a.order - b.order);
  const foot: { id: string; title: string; icon: ElementType }[] = [
    { id: "settings", title: t("section.settings"), icon: Settings },
    { id: "about", title: t("section.about"), icon: User },
    { id: "account", title: t("section.account"), icon: CreditCard },
  ];

  return (
    <Sidebar collapsible="icon" variant="inset" data-testid="sidebar">
      <SidebarHeader>
        <ProfileSwitcher {...props} />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip={t("nav.search")} onClick={onSearch} className="text-muted-foreground">
                  <Search />
                  <span>{t("nav.search")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="pt-0">
          <SidebarGroupContent>
            <SidebarMenu>
              {menu.map((view) => {
                const Icon = VIEW_ICONS[view];
                return (
                  <SidebarMenuItem key={view}>
                    <SidebarMenuButton isActive={active === view} tooltip={t(`section.${view}`)} onClick={() => onGo(view)} aria-current={active === view ? "page" : undefined}>
                      <Icon />
                      <span>{t(`section.${view}`)}</span>
                    </SidebarMenuButton>
                    {view === "inbox" && inboxCount > 0 ? <SidebarMenuBadge>{inboxCount}</SidebarMenuBadge> : null}
                  </SidebarMenuItem>
                );
              })}
              <SidebarMenuItem>
                <SidebarMenuButton tooltip={t("nav.addView")} onClick={() => setEditing(true)} className="text-muted-foreground">
                  <Plus />
                  <span>{t("nav.addView")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {ordered.length > 0 ? (
          <SidebarGroup>
            <SidebarGroupLabel>Espacios</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {ordered.map((s, i) => (
                  <SpaceEntry key={s.id} space={s} index={i} projects={projects} active={active} onGo={onGo} onNewProject={onNewProject} />
                ))}
                {props.profile ? <CustomSpaces profileId={props.profile.id} /> : null}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
      </SidebarContent>
      <SidebarFooter>
        <NextDeadline items={items} onGo={onGo} />
        <SidebarMenu>
          {foot.map((f) => (
            <SidebarMenuItem key={f.id}>
              <SidebarMenuButton isActive={active === f.id} tooltip={f.title} onClick={() => onGo(f.id)}>
                <f.icon />
                <span>{f.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={dark ? t("nav.light") : t("nav.dark")} onClick={onToggleTheme}>
              {dark ? <Sun /> : <Moon />}
              <span>{dark ? t("nav.light") : t("nav.dark")}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
      <MenuEditor open={editing} onOpenChange={setEditing} menu={menu} onMenuChange={onMenuChange} />
    </Sidebar>
  );
}
