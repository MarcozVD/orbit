import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Item, Profile, Project, Space } from "@orbit/shared";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger, GetStartedButton } from "@orbit/ui";
import { ArrowDown, ArrowUp, MoreHorizontal, Trash2 } from "lucide-react";
import { ItemSheet } from "../components/ItemSheet.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { capitalize, pluralize } from "../lib/vocabulary.ts";
import { AgentsModule } from "./AgentsModule.tsx";
import { BoardContext, type BoardApi, type NewItemDefaults } from "./BoardContext.tsx";
import { DueModule, ModuleBody } from "./modules.tsx";
import { MODULE_TITLES, projectOf, spaceOf, type ModuleKey, type PanelParams, type SectionKey } from "./sections.ts";
import {
  SIZE_HEIGHT,
  SIZE_LABEL,
  addViewModule,
  defaultViewModules,
  loadViewModules,
  modulesInSlot,
  moveViewModule,
  removeViewModule,
  resetViewModules,
  resizeViewModule,
  saveViewModules,
  slotOf,
  tabsFor,
  type ModuleSize,
  type TabId,
  type ViewModule,
} from "./view-layout.ts";
import { CalendarAgenda } from "../views/CalendarAgenda.tsx";
import { CalendarView } from "../views/CalendarView.tsx";
import { InboxView } from "../views/InboxView.tsx";
import { KanbanView } from "../views/KanbanView.tsx";
import { ListView } from "../views/ListView.tsx";
import { SummaryScreen } from "../views/SummaryScreen.tsx";

/** Module title with the profile's own words (proceso, materia…) and the space or project it is scoped to. */
export function titleFor(params: PanelParams, spaces: Space[], projects: Project[], profile: Profile | null): string {
  if (params.module === "kanban") {
    const project = projects.find((p) => p.id === params.projectId);
    if (project) return project.name;
    return spaces.find((s) => s.id === params.spaceId)?.name ?? MODULE_TITLES.kanban;
  }
  if (params.module === "projects") return `Avance de ${pluralize(profile?.vocabulary.project ?? "proyecto")}`;
  if (params.module === "entity" && profile) return `Ficha 360 · ${capitalize(profile.vocabulary.project)}`;
  if (params.module === "semaphore" && profile) return `Semáforo de ${pluralize(profile.vocabulary.project)}`;
  if (params.module === "agenda" && profile) return `Agenda · ${pluralize(profile.vocabulary.event)}`;
  return MODULE_TITLES[params.module];
}

/** What App and the notice bridge can ask of the open view. */
export interface ViewHandle {
  addModule: (module: ModuleKey) => void;
  reset: () => void;
  /** What is on screen: the theme of the active tab and the modules. Notices use it to skip what is already visible. */
  params: () => PanelParams[];
}

// The tab last used in each view lives for the session, so going back to a view finds it as it was left.
const lastTab = new Map<string, TabId>();

function ModuleMenu({ title, size, canUp, canDown, onSize, onMove, onRemove }: { title: string; size: ModuleSize; canUp: boolean; canDown: boolean; onSize: (s: ModuleSize) => void; onMove: (d: "up" | "down") => void; onRemove: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`Opciones de ${title}`} className="flex size-7 cursor-pointer items-center justify-center rounded-control text-muted-foreground hover:bg-muted hover:text-foreground">
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>TAMAÑO</DropdownMenuLabel>
        {(["S", "M", "L"] as const).map((s) => (
          <DropdownMenuItem key={s} onSelect={() => onSize(s)}>
            {SIZE_LABEL[s]}
            {s === size ? " ✓" : ""}
          </DropdownMenuItem>
        ))}
        {canUp ? (
          <DropdownMenuItem onSelect={() => onMove("up")}>
            <ArrowUp className="size-4" /> Subir
          </DropdownMenuItem>
        ) : null}
        {canDown ? (
          <DropdownMenuItem onSelect={() => onMove("down")}>
            <ArrowDown className="size-4" /> Bajar
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onSelect={onRemove}>
          <Trash2 className="size-4" /> Quitar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * A view of the app (D56): one theme (its tabs), fixed slots for modules, nothing to drag or resize.
 * The modules are saved per profile and view; an old free-board layout is converted the first time.
 */
export function ViewScreen({ section, handleRef, focusQuestionId, onNavigate }: { section: SectionKey; handleRef: { current: ViewHandle | null }; focusQuestionId?: string; onNavigate: (section: string) => void }) {
  const { profile, spaces, projects } = useOrbit();
  const profileId = profile?.id ?? "";
  const tradeProfile = profile ? { id: profile.id, kind: profile.kind } : null;
  const tabs = useMemo(() => tabsFor(section), [section]);
  const [tab, setTabState] = useState<TabId>(() => lastTab.get(`${profileId}:${section}`) ?? tabs[0]?.id ?? "summary");
  const setTab = (id: TabId) => {
    lastTab.set(`${profileId}:${section}`, id);
    setTabState(id);
  };
  const [modules, setModules] = useState<ViewModule[]>(() => loadViewModules(window.localStorage, profileId, section) ?? defaultViewModules(section, tradeProfile, projects));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ open: boolean; defaults?: NewItemDefaults }>({ open: false });
  const scope = useMemo(() => {
    const projectId = projectOf(section) ?? undefined;
    const spaceId = spaceOf(section) ?? projects.find((p) => p.id === projectId)?.space_id ?? undefined;
    return { ...(spaceId ? { spaceId } : {}), ...(projectId ? { projectId } : {}) };
  }, [section, projects]);

  const saved = useRef(false);
  useEffect(() => {
    if (!saved.current) {
      saved.current = true; // the first render only read what was there
      return;
    }
    if (profileId) saveViewModules(window.localStorage, profileId, section, modules);
  }, [modules, profileId, section]);

  const titleOf = useCallback((p: PanelParams) => titleFor(p, spaces, projects, profile), [spaces, projects, profile]);

  const openModule = useCallback(
    (module: ModuleKey, params?: Partial<PanelParams>) => {
      // A project chosen in "Avance" opens that project's own view.
      if ((module === "list" || module === "kanban") && params?.projectId) return onNavigate(`project:${params.projectId}`);
      setModules((prev) => {
        const existing = prev.find((m) => m.params.module === module);
        if (existing) {
          window.setTimeout(() => document.querySelector(`[data-box="${existing.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 0);
          return prev;
        }
        return addViewModule(prev, { module, ...params });
      });
    },
    [onNavigate],
  );

  const openItem = useCallback((item: Item | null, defaults?: NewItemDefaults) => {
    if (item) {
      setSelectedId(item.id);
      setModules((prev) => (prev.some((m) => m.params.module === "detail") ? prev : addViewModule(prev, { module: "detail" })));
    } else {
      setSheet({ open: true, defaults });
    }
  }, []);

  useEffect(() => {
    handleRef.current = {
      addModule: (module) => setModules((prev) => addViewModule(prev, { module })),
      reset: () => {
        if (profileId) resetViewModules(window.localStorage, profileId, section);
        setModules(defaultViewModules(section, tradeProfile, projects));
      },
      params: () => [...themeParams(section, tab, scope), ...modules.map((m) => m.params)],
    };
    return () => {
      handleRef.current = null;
    };
    // `tradeProfile` is rebuilt every render from `profile`; the handle only needs the current values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modules, handleRef, profileId, projects, section, tab, scope]);

  const context = useMemo<BoardApi>(() => ({ selectedId, select: setSelectedId, openItem, openModule, focusQuestionId }), [selectedId, openItem, openModule, focusQuestionId]);

  const side = modulesInSlot(modules, "side");
  const bottom = modulesInSlot(modules, "bottom");
  const update = (fn: (m: ViewModule[]) => ViewModule[]) => setModules((prev) => fn(prev));

  const renderModule = (m: ViewModule) => {
    const title = titleOf(m.params);
    const group = slotOf(m.params.module) === "side" ? side : bottom;
    const at = group.findIndex((x) => x.id === m.id);
    return (
      <section key={m.id} data-box={m.id} aria-label={title} className="flex flex-col overflow-hidden rounded-card border border-border bg-surface" style={{ height: SIZE_HEIGHT[m.size] }}>
        <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border px-3.5">
          <h2 className="min-w-0 truncate text-sm font-semibold">{title}</h2>
          <ModuleMenu title={title} size={m.size} canUp={at > 0} canDown={at < group.length - 1} onSize={(s) => update((p) => resizeViewModule(p, m.id, s))} onMove={(d) => update((p) => moveViewModule(p, m.id, d))} onRemove={() => update((p) => removeViewModule(p, m.id))} />
        </header>
        <div className="orbit-panel orbit-scroll min-h-0 flex-1 p-3" data-module={m.params.module}>
          <ModuleBody params={m.params} />
        </div>
      </section>
    );
  };

  const main = (
    <div data-testid="view-main">
      {tab === "summary" ? <SummaryScreen /> : null}
      {tab === "inbox" ? <InboxView onOpenItem={openItem} /> : null}
      {tab === "agenda" ? <CalendarAgenda /> : null}
      {tab === "month" ? <CalendarView onOpenItem={openItem} /> : null}
      {tab === "agents" ? <AgentsModule questionId={focusQuestionId} /> : null}
      {tab === "board" ? <KanbanView spaceId={scope.spaceId ?? null} projectId={scope.projectId ?? null} onOpenItem={openItem} /> : null}
      {tab === "list" ? <ListView projectId={scope.projectId ?? null} spaceId={scope.spaceId ?? null} onClearProject={() => undefined} onOpenItem={openItem} /> : null}
      {tab === "due" ? <DueModule spaceId={scope.spaceId} projectId={scope.projectId} /> : null}
    </div>
  );

  return (
    <BoardContext.Provider value={context}>
      <div className="orbit-scroll h-full px-6 pb-6" data-testid="view-screen">
        <div className="flex items-center gap-2 pb-4">
          {tabs.length > 1 ? (
            <div role="tablist" aria-label="Subvistas" className="inline-flex gap-0.5 rounded-card border border-border bg-surface p-1">
              {tabs.map((x) => (
                <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)} className={`cursor-pointer rounded-control px-3.5 py-1.5 text-sm transition-colors ${tab === x.id ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                  {x.label}
                </button>
              ))}
            </div>
          ) : null}
          <div className="ml-auto">
            {tab === "agenda" || tab === "due" ? (
              <GetStartedButton variant="accent" size="sm" onClick={() => openItem(null, { spaceId: scope.spaceId ?? null, projectId: scope.projectId ?? null })}>
                {t("action.create")}
              </GetStartedButton>
            ) : null}
          </div>
        </div>
        <div className={`grid items-start gap-4 ${side.length > 0 ? "xl:grid-cols-[minmax(0,1fr)_360px]" : ""}`}>
          <div className="flex min-w-0 flex-col gap-4">
            <section className="min-h-[420px] rounded-card border border-border bg-surface p-4" aria-label="Contenido">
              {main}
            </section>
            {bottom.map(renderModule)}
          </div>
          {side.length > 0 ? <aside className="flex flex-col gap-4">{side.map(renderModule)}</aside> : null}
        </div>
      </div>
      <ItemSheet open={sheet.open} onOpenChange={(open) => setSheet((s) => ({ ...s, open }))} item={null} defaults={sheet.defaults} />
    </BoardContext.Provider>
  );
}

/** The module params the active tab shows, for "what is on screen" (notices). */
function themeParams(section: SectionKey, tab: TabId, scope: { spaceId?: string; projectId?: string }): PanelParams[] {
  switch (tab) {
    case "summary":
      return [{ module: "plan" }, { module: "due" }];
    case "inbox":
      return [{ module: "inbox" }];
    case "agenda":
    case "month":
      return [{ module: "calendar" }];
    case "agents":
      return [{ module: "agents" }];
    case "board":
      return [{ module: "kanban", ...scope }];
    case "list":
      return [{ module: "list", ...scope }];
    case "due":
      return [{ module: "due", ...scope }];
    default:
      void section;
      return [];
  }
}
