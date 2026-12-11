import { useCallback, useEffect, useMemo, useState } from "react";
import { GridLayout, useContainerWidth, type Layout } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import type { Item, Profile, Project, Space } from "@orbit/shared";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@orbit/ui";
import { Maximize2, MoreHorizontal, Minimize2 } from "lucide-react";
import { ItemSheet } from "../components/ItemSheet.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { capitalize, pluralize } from "../lib/vocabulary.ts";
import { BoardContext, type BoardApi, type NewItemDefaults } from "./BoardContext.tsx";
import {
  COLS,
  MARGIN,
  MIN_H,
  MIN_W,
  MODULE_TITLES,
  NARROW_PX,
  ROW_HEIGHT,
  SIZES,
  addBox,
  defaultBoxes,
  loadBoxes,
  moveBox,
  removeBox,
  resetBoxes,
  resizeBox,
  saveBoxes,
  stackOrder,
  type BoxSpec,
  type Direction,
  type ModuleKey,
  type PanelParams,
  type SectionKey,
  type SizeKey,
} from "./sections.ts";
import { ModuleBody } from "./modules.tsx";

/** Box title with the profile's own words (proceso, materia…) and the space or project it is scoped to. */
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

const DIRECTIONS: { dir: Direction; label: string }[] = [
  { dir: "up", label: "Mover arriba" },
  { dir: "down", label: "Mover abajo" },
  { dir: "left", label: "Mover a la izquierda" },
  { dir: "right", label: "Mover a la derecha" },
];

function BoxMenu({ title, maximized, onSize, onMove, onMaximize, onRemove }: { title: string; maximized: boolean; onSize: (s: SizeKey) => void; onMove: (d: Direction) => void; onMaximize: () => void; onRemove: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`Opciones de ${title}`} className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-control text-muted-foreground hover:bg-muted data-[state=open]:bg-muted">
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>TAMAÑO</DropdownMenuLabel>
        {(Object.keys(SIZES) as SizeKey[]).map((k) => (
          <DropdownMenuItem key={k} onSelect={() => onSize(k)}>
            {SIZES[k].label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem onSelect={onMaximize}>{maximized ? "Restaurar" : "Maximizar"}</DropdownMenuItem>
        <DropdownMenuLabel>MOVER</DropdownMenuLabel>
        {DIRECTIONS.map((d) => (
          <DropdownMenuItem key={d.dir} onSelect={() => onMove(d.dir)}>
            {d.label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuLabel>MÓDULO</DropdownMenuLabel>
        <DropdownMenuItem onSelect={onRemove}>Quitar</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export interface SectionBoardHandle {
  addModule: (module: ModuleKey) => void;
  reset: () => void;
  /** Modules of the boxes on screen now (for "is the person already looking at it?"). */
  params: () => PanelParams[];
}

const STEP_MS = 220;

/**
 * The board of one section (D46): boxes on a 12-column grid. Each box does one thing, drags by its
 * header, resizes from its corner and has a menu (size, maximise, move, remove) that is also the
 * keyboard alternative. Saved per profile and section.
 */
export function SectionBoard({ section, handleRef, animateBuild = false, focusQuestionId }: { section: SectionKey; handleRef: { current: SectionBoardHandle | null }; animateBuild?: boolean; focusQuestionId?: string }) {
  const { profile, spaces, projects } = useOrbit();
  const profileId = profile?.id ?? "";
  const saved = useMemo(() => loadBoxes(window.localStorage, profileId, section), [profileId, section]);
  const [boxes, setBoxes] = useState<BoxSpec[]>(() => saved ?? defaultBoxes(section, projects, spaces, profile));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [maximized, setMaximized] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ open: boolean; defaults?: NewItemDefaults }>({ open: false });
  const [revealed, setRevealed] = useState(() => (animateBuild && !saved && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : Number.POSITIVE_INFINITY));
  const { width, containerRef, mounted } = useContainerWidth();
  const narrow = width < NARROW_PX;

  // The grid is rebuilt per section (the parent keys this component), so state starts fresh from storage.
  useEffect(() => {
    if (!Number.isFinite(revealed)) return;
    if (revealed >= boxes.length) {
      setRevealed(Number.POSITIVE_INFINITY);
      return;
    }
    const id = window.setTimeout(() => setRevealed((n) => n + 1), STEP_MS);
    return () => window.clearTimeout(id);
  }, [revealed, boxes.length]);

  useEffect(() => {
    if (Number.isFinite(revealed)) return; // still building in view: nothing to save yet
    if (profileId) saveBoxes(window.localStorage, profileId, section, boxes);
  }, [boxes, profileId, section, revealed]);

  const titleOf = useCallback((p: PanelParams) => titleFor(p, spaces, projects, profile), [spaces, projects, profile]);

  const update = (fn: (b: BoxSpec[]) => BoxSpec[]) => setBoxes((prev) => fn(prev));

  const openModule = useCallback(
    (module: ModuleKey, params?: Partial<PanelParams>) => {
      setBoxes((prev) => {
        const existing = prev.find((b) => b.params.module === module && (module !== "kanban" || b.params.spaceId === params?.spaceId));
        if (existing) {
          window.setTimeout(() => document.querySelector(`[data-box="${existing.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 0);
          return params?.projectId !== undefined ? prev.map((b) => (b.id === existing.id ? { ...b, params: { ...b.params, ...params } } : b)) : prev;
        }
        return addBox(prev, { module, ...params });
      });
    },
    [],
  );

  const openItem = useCallback(
    (item: Item | null, defaults?: NewItemDefaults) => {
      if (item) {
        setSelectedId(item.id);
        setBoxes((prev) => (prev.some((b) => b.params.module === "detail") ? prev : addBox(prev, { module: "detail" })));
      } else {
        setSheet({ open: true, defaults });
      }
    },
    [],
  );

  useEffect(() => {
    handleRef.current = {
      addModule: (module) => setBoxes((prev) => addBox(prev, { module, ...(module === "kanban" && spaces[0] ? { spaceId: spaces[0].id } : {}) })),
      reset: () => {
        if (profileId) resetBoxes(window.localStorage, profileId, section);
        setMaximized(null);
        setBoxes(defaultBoxes(section, projects, spaces, profile));
      },
      params: () => boxes.map((b) => b.params),
    };
    return () => {
      handleRef.current = null;
    };
  }, [boxes, handleRef, profile, profileId, projects, section, spaces]);

  const context = useMemo<BoardApi>(() => ({ selectedId, select: setSelectedId, openItem, openModule, focusQuestionId }), [selectedId, openItem, openModule, focusQuestionId]);

  const layout: Layout = useMemo(() => boxes.map((b) => ({ i: b.id, x: b.x, y: b.y, w: b.w, h: b.h, minW: MIN_W, minH: MIN_H })), [boxes]);

  const onLayoutChange = (next: Layout) => {
    setBoxes((prev) => {
      let changed = false;
      const merged = prev.map((b) => {
        const l = next.find((n) => n.i === b.id);
        if (!l || (l.x === b.x && l.y === b.y && l.w === b.w && l.h === b.h)) return b;
        changed = true;
        return { ...b, x: l.x, y: l.y, w: l.w, h: l.h };
      });
      return changed ? merged : prev;
    });
  };

  const shown = boxes.filter((_, i) => i < revealed);

  const renderBox = (b: BoxSpec, style?: React.CSSProperties, className?: string) => {
    const title = titleOf(b.params);
    const isMax = maximized === b.id;
    return (
      <section key={b.id} data-box={b.id} data-module={b.params.module} aria-label={title} className={`orbit-box ${className ?? ""}`} style={style}>
        <header className="box-handle flex h-9 shrink-0 cursor-grab items-center justify-between gap-2 border-b border-border px-3 active:cursor-grabbing">
          <h2 className="min-w-0 truncate text-[13px] font-medium">{title}</h2>
          <div className="flex items-center gap-0.5">
            <button type="button" aria-label={isMax ? `Restaurar ${title}` : `Maximizar ${title}`} onClick={() => setMaximized(isMax ? null : b.id)} className="flex size-7 cursor-pointer items-center justify-center rounded-control text-muted-foreground hover:bg-muted">
              {isMax ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            </button>
            <BoxMenu
              title={title}
              maximized={isMax}
              onSize={(s) => update((p) => resizeBox(p, b.id, s))}
              onMove={(d) => update((p) => moveBox(p, b.id, d))}
              onMaximize={() => setMaximized(isMax ? null : b.id)}
              onRemove={() => {
                update((p) => removeBox(p, b.id));
                if (isMax) setMaximized(null);
              }}
            />
          </div>
        </header>
        <div className="orbit-panel orbit-scroll min-h-0 flex-1 p-3" data-module={b.params.module}>
          <ModuleBody key={b.params.projectId ?? "all"} params={b.params} />
        </div>
      </section>
    );
  };

  const maxBox = maximized ? boxes.find((b) => b.id === maximized) : undefined;

  return (
    <BoardContext.Provider value={context}>
      <div ref={containerRef} className="orbit-scroll h-full p-3" data-testid="section-board">
        {boxes.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">Esta sección no tiene módulos. Usa «Añadir módulo» para armarla.</p>
        ) : maxBox ? (
          <div className="flex h-full min-h-[360px] flex-col">{renderBox(maxBox, undefined, "flex h-full flex-col")}</div>
        ) : narrow ? (
          <div className="flex flex-col gap-3">{stackOrder(shown).map((b) => renderBox(b, { height: Math.max(b.h, 8) * (ROW_HEIGHT + MARGIN) }, "flex flex-col"))}</div>
        ) : (
          mounted && (
            <GridLayout
              width={width}
              layout={layout.filter((l) => shown.some((b) => b.id === l.i))}
              gridConfig={{ cols: COLS, rowHeight: ROW_HEIGHT, margin: [MARGIN, MARGIN], containerPadding: [0, 0], maxRows: Number.POSITIVE_INFINITY }}
              dragConfig={{ enabled: true, bounded: false, handle: ".box-handle", cancel: "button, a, input, select, textarea", threshold: 3 }}
              resizeConfig={{ enabled: true, handles: ["se"] }}
              onLayoutChange={onLayoutChange}
            >
              {shown.map((b) => renderBox(b, undefined, "flex flex-col"))}
            </GridLayout>
          )
        )}
      </div>
      <ItemSheet open={sheet.open} onOpenChange={(open) => setSheet((s) => ({ ...s, open }))} item={null} defaults={sheet.defaults} />
    </BoardContext.Provider>
  );
}
