import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DockviewReact, type DockviewApi, type DockviewReadyEvent, type IDockviewHeaderActionsProps, type IDockviewPanelProps } from "dockview-react";
import "dockview-react/dist/styles/dockview.css";
import type { Item, Profile, Space } from "@orbit/shared";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@orbit/ui";
import { MoreHorizontal } from "lucide-react";
import { ItemSheet } from "../components/ItemSheet.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { pluralize } from "../lib/vocabulary.ts";
import { BoardContext, type BoardApi, type NewItemDefaults } from "./BoardContext.tsx";
import { CATALOG, MODULE_TITLES, ROOT, defaultBoard, loadLayout, nextPanelId, resetLayout, saveLayout, type ModuleKey, type PanelParams, type PanelSpec } from "./layouts.ts";
import { ModuleBody } from "./modules.tsx";
import { NoticeBridge } from "./NoticeBridge.tsx";

const NARROW = "(max-width: 1023px)";
const COMPONENT = "module";
const BUILD_STEP_MS = 220;

/** Tab title of a module, with the profile's own words (proceso, materia…). */
export function titleFor(params: PanelParams, spaces: Space[], profile: Profile | null): string {
  if (params.module === "kanban") return spaces.find((s) => s.id === params.spaceId)?.name ?? MODULE_TITLES.kanban;
  if (params.module === "projects") return `Avance de ${pluralize(profile?.vocabulary.project ?? "proyecto")}`;
  if (params.module === "agenda" && profile) return `Agenda · ${pluralize(profile.vocabulary.event)}`;
  return MODULE_TITLES[params.module];
}

function ModulePanel({ params }: IDockviewPanelProps<PanelParams>) {
  return (
    <div className="orbit-panel h-full overflow-auto p-3" data-module={params.module}>
      <ModuleBody key={params.projectId ?? "all"} params={params} />
    </div>
  );
}

/** Menu in every group header: move or split without dragging (keyboard and menu alternative, T19 §6). */
function HeaderActions({ containerApi, group, activePanel }: IDockviewHeaderActionsProps) {
  if (!activePanel) return null;
  const others = containerApi.groups.filter((g) => g.id !== group.id);
  const move = (target: (typeof others)[number] | typeof group, position: "right" | "bottom" | "center") =>
    activePanel.api.moveTo({ group: target, position });
  const label = (g: (typeof others)[number]) => g.activePanel?.title ?? g.id;
  return (
    <div className="flex h-full items-center pr-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={`Opciones del módulo ${activePanel.title ?? ""}`} className="flex size-6 cursor-pointer items-center justify-center rounded-control text-muted-foreground hover:bg-muted data-[state=open]:bg-muted">
            <MoreHorizontal className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {group.panels.length > 1 && (
            <>
              <DropdownMenuLabel>DIVIDIR ESTE GRUPO</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => move(group, "right")}>Dividir a la derecha</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => move(group, "bottom")}>Dividir abajo</DropdownMenuItem>
            </>
          )}
          {others.length > 0 && (
            <>
              <DropdownMenuLabel>MOVER A LA DERECHA DE</DropdownMenuLabel>
              {others.map((g) => (
                <DropdownMenuItem key={`r${g.id}`} onSelect={() => move(g, "right")}>
                  {label(g)}
                </DropdownMenuItem>
              ))}
              <DropdownMenuLabel>MOVER DEBAJO DE</DropdownMenuLabel>
              {others.map((g) => (
                <DropdownMenuItem key={`b${g.id}`} onSelect={() => move(g, "bottom")}>
                  {label(g)}
                </DropdownMenuItem>
              ))}
              <DropdownMenuLabel>MOVER A PESTAÑA EN</DropdownMenuLabel>
              {others.map((g) => (
                <DropdownMenuItem key={`c${g.id}`} onSelect={() => move(g, "center")}>
                  {label(g)}
                </DropdownMenuItem>
              ))}
            </>
          )}
          <DropdownMenuLabel>MÓDULO</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => activePanel.api.close()}>Cerrar módulo</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export interface BoardHandle {
  addModule: (module: ModuleKey) => void;
  /** Show the module: focus it if it is open, add it if not. */
  focusModule: (module: ModuleKey) => void;
  reset: () => void;
}

/** The one board (D34): dockview with every module as a panel. Keyed by profile id by its parent. */
export function Board({ handleRef, animateBuild = false }: { handleRef: { current: BoardHandle | null }; animateBuild?: boolean }) {
  const { profile, spaces } = useOrbit();
  const [api, setApi] = useState<DockviewApi | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ open: boolean; defaults?: NewItemDefaults }>({ open: false });
  const loading = useRef(true);
  const wideLayout = useRef<unknown>(null);
  const narrow = useRef(false);
  const profileId = profile?.id ?? "";

  const titleOf = useCallback((params: PanelParams) => titleFor(params, spaces, profile), [spaces, profile]);

  // Step timers check `mounted` instead of being cleared: React's dev double-mount would cancel them.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const addSpec = useCallback(
    (a: DockviewApi, spec: PanelSpec) => {
        a.addPanel({
          id: spec.id,
          component: COMPONENT,
          title: titleOf(spec.params),
          params: spec.params,
          ...(spec.placement
            ? { position: spec.placement.reference === ROOT ? { direction: spec.placement.direction } : { referencePanel: spec.placement.reference, direction: spec.placement.direction } }
            : {}),
          ...(spec.size?.width ? { initialWidth: spec.size.width } : {}),
          ...(spec.size?.height ? { initialHeight: spec.size.height } : {}),
        });
    },
    [titleOf],
  );

  const applyDefaults = useCallback(
    (a: DockviewApi) => {
      a.clear();
      for (const spec of defaultBoard(profile?.kind, spaces)) addSpec(a, spec);
    },
    [addSpec, profile?.kind, spaces],
  );

  /** The modules of the home board appear one by one (200 ms apart; all at once if motion is reduced). */
  const buildInView = useCallback(
    (a: DockviewApi) => {
      a.clear();
      const specs = defaultBoard(profile?.kind, spaces);
      specs.forEach((spec, i) => {
        window.setTimeout(() => {
          if (!mounted.current) return;
          addSpec(a, spec);
          if (i === specs.length - 1) {
            loading.current = false;
            saveLayout(window.localStorage, profileId, a.toJSON());
          }
        }, i * BUILD_STEP_MS);
      });
    },
    [addSpec, profile?.kind, profileId, spaces],
  );

  const mergeIntoTabs = useCallback((a: DockviewApi) => {
    const [first, ...rest] = a.panels;
    if (!first) return;
    wideLayout.current = a.toJSON();
    narrow.current = true;
    for (const p of rest) p.api.moveTo({ group: first.group, position: "center" });
    first.api.setActive();
  }, []);

  const onReady = useCallback(
    (e: DockviewReadyEvent) => {
      const a = e.api;
      const saved = loadLayout(window.localStorage, profileId);
      let restored = false;
      if (saved) {
        try {
          a.fromJSON(saved as Parameters<DockviewApi["fromJSON"]>[0]);
          restored = a.panels.length > 0;
        } catch {
          restored = false;
        }
      }
      if (!restored && animateBuild && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) buildInView(a);
      else {
        if (!restored) applyDefaults(a);
        loading.current = false;
      }
      a.onDidLayoutChange(() => {
        if (!loading.current && !narrow.current) saveLayout(window.localStorage, profileId, a.toJSON());
      });
      if (window.matchMedia(NARROW).matches) mergeIntoTabs(a);
      setApi(a);
    },
    [animateBuild, applyDefaults, buildInView, mergeIntoTabs, profileId],
  );

  // Under 1024 px the modules become tabs; going back to wide restores the arrangement.
  useEffect(() => {
    if (!api) return;
    const query = window.matchMedia(NARROW);
    const onChange = () => {
      if (query.matches && !narrow.current) mergeIntoTabs(api);
      else if (!query.matches && narrow.current) {
        narrow.current = false;
        loading.current = true;
        if (wideLayout.current) api.fromJSON(wideLayout.current as Parameters<DockviewApi["fromJSON"]>[0]);
        loading.current = false;
      }
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [api, mergeIntoTabs]);

  const findPanel = useCallback(
    (module: ModuleKey, params?: Partial<PanelParams>) =>
      api?.panels.find((p) => {
        const pp = p.params as PanelParams | undefined;
        return pp?.module === module && (module !== "kanban" || pp.spaceId === params?.spaceId);
      }),
    [api],
  );

  const openModule = useCallback(
    (module: ModuleKey, params?: Partial<PanelParams>) => {
      if (!api) return;
      const existing = findPanel(module, params);
      if (existing) {
        if (params?.projectId !== undefined || params?.questionId !== undefined) existing.api.updateParameters({ ...(existing.params as PanelParams), ...params });
        existing.api.setActive();
        return;
      }
      const full: PanelParams = { module, ...params };
      const id = nextPanelId(module, api.panels.map((p) => p.id));
      const reference = api.activePanel ?? api.panels[0];
      api.addPanel({
        id,
        component: COMPONENT,
        title: titleOf(full),
        params: full,
        ...(reference && !narrow.current ? { position: { referencePanel: reference.id, direction: "right" as const } } : {}),
      });
    },
    [api, findPanel, titleOf],
  );

  const openItem = useCallback(
    (item: Item | null, defaults?: NewItemDefaults) => {
      if (item) {
        setSelectedId(item.id);
        if (!findPanel("detail")) openModule("detail");
      } else {
        setSheet({ open: true, defaults });
      }
    },
    [findPanel, openModule],
  );

  useEffect(() => {
    handleRef.current = {
      focusModule: (module) => openModule(module),
      addModule: (module) => {
        if (module === "kanban" && spaces[0]) openModule("kanban", { spaceId: (api?.panels.length ? spaces[Math.min(api.panels.filter((p) => (p.params as PanelParams).module === "kanban").length, spaces.length - 1)] : spaces[0]).id });
        else if (module === "detail" && findPanel("detail")) findPanel("detail")?.api.setActive();
        else if (api) {
          const full: PanelParams = { module };
          const id = nextPanelId(module, api.panels.map((p) => p.id));
          const reference = api.activePanel ?? api.panels[0];
          api.addPanel({ id, component: COMPONENT, title: titleOf(full), params: full, ...(reference && !narrow.current ? { position: { referencePanel: reference.id, direction: "right" as const } } : {}) });
        }
      },
      reset: () => {
        if (!api) return;
        resetLayout(window.localStorage, profileId);
        narrow.current = false;
        loading.current = true;
        applyDefaults(api);
        loading.current = false;
        if (window.matchMedia(NARROW).matches) mergeIntoTabs(api);
      },
    };
    return () => {
      handleRef.current = null;
    };
  }, [api, applyDefaults, findPanel, handleRef, mergeIntoTabs, openModule, profileId, spaces, titleOf]);

  const context = useMemo<BoardApi>(() => ({ selectedId, select: setSelectedId, openItem, openModule }), [selectedId, openItem, openModule]);

  return (
    <BoardContext.Provider value={context}>
      <DockviewReact className="dockview-theme-orbit h-full" components={{ [COMPONENT]: ModulePanel }} rightHeaderActionsComponent={HeaderActions} onReady={onReady} />
      <NoticeBridge api={api} openModule={openModule} />
      <ItemSheet open={sheet.open} onOpenChange={(open) => setSheet((s) => ({ ...s, open }))} item={null} defaults={sheet.defaults} />
    </BoardContext.Provider>
  );
}

export { CATALOG };
