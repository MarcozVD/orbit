import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Item, Profile, Project, Space } from "@orbit/shared";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, Tabs, TabsList, TabsTrigger } from "@orbit/ui";
import { ArrowDown, ArrowUp, ChevronDown, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { buildToday } from "../lib/today.ts";
import { judicialTerms, scheduledEvents, upcomingStudyBlocks } from "../lib/trade-engines.ts";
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
  addableModules,
  addViewModule,
  defaultViewModules,
  suggestedTab,
  loadViewModules,
  modulesInSlot,
  moveViewModule,
  removeViewModule,
  resetViewModules,
  resizeViewModule,
  saveViewModules,
  slotOf,
  tabsFor,
  toggleViewModule,
  type ModuleSize,
  type TabId,
  type ViewModule,
} from "./view-layout.ts";
import { CalendarAgenda } from "../views/CalendarAgenda.tsx";
import { CalendarMonth } from "../views/CalendarMonth.tsx";
import { InboxView } from "../views/InboxView.tsx";
import { KanbanView } from "../views/KanbanView.tsx";
import { ListView } from "../views/ListView.tsx";
import { SummaryScreen } from "../views/SummaryScreen.tsx";
import { TableView } from "../views/TableView.tsx";
import { TimelineView } from "../views/TimelineView.tsx";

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

function ModuleMenu({ title, size, canUp, canDown, onSize, onMove, onRemove }: { title: string; size?: ModuleSize; canUp: boolean; canDown: boolean; onSize: (s: ModuleSize) => void; onMove: (d: "up" | "down") => void; onRemove: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Opciones de ${title}`} />}>
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {size && <DropdownMenuGroup>
          <DropdownMenuLabel>TAMAÑO</DropdownMenuLabel>
          {(["S", "M", "L"] as const).map((s) => (
            <DropdownMenuItem key={s} onClick={() => onSize(s)}>
              {SIZE_LABEL[s]}
              {s === size ? " ✓" : ""}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>}
        {size && <DropdownMenuSeparator />}
        {canUp ? (
          <DropdownMenuItem onClick={() => onMove("up")}>
            <ArrowUp className="size-4" /> Subir
          </DropdownMenuItem>
        ) : null}
        {canDown ? (
          <DropdownMenuItem onClick={() => onMove("down")}>
            <ArrowDown className="size-4" /> Bajar
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onClick={onRemove}>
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
export function ViewScreen({ section, handleRef, focusQuestionId, onNavigate, openSheet, sheetItemId }: { section: SectionKey; handleRef: { current: ViewHandle | null }; focusQuestionId?: string; onNavigate: (section: string) => void; openSheet: BoardApi["openItem"]; sheetItemId: string | null }) {
  const { profile, spaces, projects, items, today } = useOrbit();
  const profileId = profile?.id ?? "";
  const tradeProfile = profile ? { id: profile.id, kind: profile.kind } : null;
  const tabs = useMemo(() => tabsFor(section), [section]);
  const suggested = suggestedTab(profile?.id);
  const [tab, setTabState] = useState<TabId>(() => lastTab.get(`${profileId}:${section}`) ?? tabs[0]?.id ?? "summary");
  const setTab = (id: TabId) => {
    lastTab.set(`${profileId}:${section}`, id);
    setTabState(id);
  };
  const [modules, setModules] = useState<ViewModule[]>(() => loadViewModules(window.localStorage, profileId, section) ?? defaultViewModules(section, tradeProfile, projects));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const pendingModule = useRef<string | null>(null);
  const scope = useMemo(() => {
    const projectId = projectOf(section) ?? undefined;
    const spaceId = spaceOf(section) ?? projects.find((p) => p.id === projectId)?.space_id ?? undefined;
    return { ...(spaceId ? { spaceId } : {}), ...(projectId ? { projectId } : {}) };
  }, [section, projects]);

  useEffect(() => {
    if (profileId) saveViewModules(window.localStorage, profileId, section, modules);
    if (pendingModule.current) {
      const id = pendingModule.current;
      pendingModule.current = null;
      document.querySelector<HTMLElement>(`[data-box="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "start" });
    }
  }, [modules, profileId, section]);

  const titleOf = useCallback((p: PanelParams) => titleFor(p, spaces, projects, profile), [spaces, projects, profile]);

  const openModule = useCallback(
    (module: ModuleKey, params?: Partial<PanelParams>) => {
      // A project chosen in "Avance" opens that project's own view.
      if ((module === "list" || module === "kanban") && params?.projectId) return onNavigate(`project:${params.projectId}`);
      const existing = modules.find((m) => m.params.module === module);
      const next = existing ? (existing.collapsed ? toggleViewModule(modules, existing.id) : [...modules]) : addViewModule(modules, { module, ...params });
      pendingModule.current = existing?.id ?? next[next.length - 1].id;
      setModules(next);
    },
    [onNavigate, modules],
  );

  const openItem = useCallback((item: Item | null, defaults?: NewItemDefaults) => {
    if (item) setSelectedId(item.id);
    openSheet(item, defaults);
  }, [openSheet]);

  const addModule = useCallback((module: ModuleKey) => {
    const next = addViewModule(modules, { module });
    pendingModule.current = next[next.length - 1].id;
    setModules(next);
  }, [modules]);

  useEffect(() => {
    handleRef.current = {
      addModule,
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
  }, [modules, handleRef, profileId, projects, section, tab, scope, addModule]);

  const context = useMemo<BoardApi>(() => ({ selectedId, sheetItemId, select: setSelectedId, openItem, openModule, focusQuestionId }), [selectedId, sheetItemId, openItem, openModule, focusQuestionId]);

  const side = section === "today" ? modules : modulesInSlot(modules, "side");
  const bottom = modulesInSlot(modules, "bottom");
  const update = (fn: (m: ViewModule[]) => ViewModule[]) => setModules((prev) => fn(prev));
  const counts = useMemo(() => {
    const model = buildToday(items, projects, today);
    return {
      due: model.deadlines.length,
      agenda: model.agenda.length,
      plan: model.plan.filter(b => b.status !== "dismissed").length,
      inbox: items.filter(i => i.status === "backlog" && i.kind !== "time_block").length,
      projects: projects.length,
      "judicial-terms": judicialTerms(items, today).length,
      "case-file": projects.filter(p => p.space_id === "space:procesos").length,
      "hearing-prep": scheduledEvents(items, today, "space:audiencias").length,
      "study-blocks": upcomingStudyBlocks(items, Date.now()).length,
      "client-status": projects.filter(p => p.space_id === "space:clientes").length,
      "control-agenda": scheduledEvents(items, today, "space:agenda-medica").length,
      "patient-followup": projects.filter(p => p.space_id === "space:pacientes").length,
    } as Partial<Record<ModuleKey, number>>;
  }, [items, projects, today]);

  const renderModule = (m: ViewModule) => {
    const title = titleOf(m.params);
    const group = section === "today" || slotOf(m.params.module) === "side" ? side : bottom;
    const at = group.findIndex((x) => x.id === m.id);
    const count = m.params.spaceId || m.params.projectId ? undefined : counts[m.params.module];
    const bounded = ["agents", "workflows", "inbox", "projects", "list", "kanban", "calendar"].includes(m.params.module);
    const bodyId = `module-${m.id}`;
    return (
      <section key={m.id} data-box={m.id} aria-label={title} data-reveal className="panel min-w-0">
        <header className="flex items-center pr-1">
          <h2 className="min-w-0 flex-1">
            <button type="button" aria-expanded={!m.collapsed} aria-controls={bodyId}
              onClick={() => update(p => toggleViewModule(p, m.id))}
              className="flex w-full cursor-pointer items-center gap-2 rounded-control px-3 py-2.5 text-left text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-brand">
              <span className="min-w-0 flex-1">{title}</span>
              {count !== undefined && <span className="text-xs font-normal tabular-nums text-muted-foreground">{count}</span>}
              <span className="text-xs font-normal text-muted-foreground">{t(m.collapsed ? "board.open" : "board.close")}</span>
              <ChevronDown aria-hidden className={`size-4 shrink-0 ${m.collapsed ? "" : "rotate-180"}`} />
            </button>
          </h2>
          <ModuleMenu title={title} size={bounded ? m.size : undefined} canUp={at > 0} canDown={at < group.length - 1} onSize={(s) => update((p) => resizeViewModule(p, m.id, s))} onMove={(d) => update((p) => moveViewModule(p, m.id, d, section === "today"))} onRemove={() => update((p) => removeViewModule(p, m.id))} />
        </header>
        <div id={bodyId} hidden={m.collapsed} className={bounded ? "orbit-panel orbit-scroll min-h-0 flex-1 p-3 @container" : "orbit-panel min-w-0 p-3 @container"}
          style={bounded ? { maxHeight: SIZE_HEIGHT[m.size] } : undefined} data-module={m.params.module}>
          <ModuleBody params={m.params} boardSpaceId={spaceOf(section)} active={!m.collapsed} />
        </div>
      </section>
    );
  };

  const main = (
    <div data-testid="view-main">
      {tab === "summary" ? <SummaryScreen /> : null}
      {tab === "inbox" ? <InboxView onOpenItem={openItem} /> : null}
      {tab === "agenda" ? <CalendarAgenda /> : null}
      {tab === "month" ? <CalendarMonth onOpenDay={() => setTab("agenda")} /> : null}
      {tab === "agents" ? <AgentsModule questionId={focusQuestionId} /> : null}
      {tab === "board" ? <KanbanView spaceId={scope.spaceId ?? null} projectId={scope.projectId ?? null} onOpenItem={openItem} /> : null}
      {tab === "list" ? <ListView projectId={scope.projectId ?? null} spaceId={scope.spaceId ?? null} onClearProject={() => undefined} onOpenItem={openItem} /> : null}
      {tab === "table" ? <TableView spaceId={scope.spaceId ?? null} projectId={scope.projectId ?? null} onOpenItem={openItem} /> : null}
      {tab === "timeline" ? <TimelineView spaceId={scope.spaceId ?? null} projectId={scope.projectId ?? null} onOpenItem={openItem} /> : null}
      {tab === "due" ? <DueModule spaceId={scope.spaceId} projectId={scope.projectId} /> : null}
    </div>
  );

  return (
    <BoardContext.Provider value={context}>
      <div className="orbit-scroll h-full px-6 pb-6 pt-5" data-testid="view-screen">
        <div className="flex flex-wrap items-center gap-2 pb-4">
          {tabs.length > 1 ? (
            <Tabs className="min-w-0 max-w-full" value={tab} onValueChange={(v) => setTab(v as TabId)}>
              <TabsList aria-label="Subvistas" className="max-w-full flex-wrap" style={{ height: "auto" }}>
                {tabs.map((x) => (
                  <TabsTrigger key={x.id} value={x.id} className="h-7">
                    {x.label}
                    {x.id === suggested ? <span className="ml-1 rounded-field border border-border px-1 text-[10px] font-normal text-muted-foreground">sugerida</span> : null}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          ) : null}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button data-item-sheet-fallback variant="accent" size="sm" onClick={() => openItem(null, tab === "inbox" ? { status: "backlog" } : scope)}>
              <Plus aria-hidden /> {t("action.create")}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
                {t("board.add")} <ChevronDown aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {addableModules(profileId).map((key) => (
                  <DropdownMenuItem key={key} onClick={() => addModule(key)}>
                    {MODULE_TITLES[key]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {/* The side column only when there is room for it (T50): with the assistant panel open the view
            narrows, so Detail and the other side blocks go under the main content, full width. */}
        <div className="@container">
        <div className={`grid items-start gap-3 ${side.length === 0 ? "" : section === "today" ? "@min-[860px]:grid-cols-[minmax(0,1fr)_390px]" : "@min-[1100px]:grid-cols-[minmax(0,1fr)_360px]"}`}>
          <div className="flex min-w-0 flex-col gap-4">
            <section className="min-h-[260px]" aria-label="Contenido" data-reveal>
              {main}
            </section>
            {section !== "today" && bottom.map(renderModule)}
          </div>
          {side.length > 0 ? <aside className="flex min-w-0 flex-col gap-2">{side.map(renderModule)}</aside> : null}
        </div>
        </div>
      </div>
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
    case "table":
    case "timeline":
      return [{ module: "list", ...scope }];
    case "due":
      return [{ module: "due", ...scope }];
    default:
      void section;
      return [];
  }
}
