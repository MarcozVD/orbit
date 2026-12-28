import { ClientStatusModule, DianCalendarModule } from "./AccountingModules.tsx";
import { ControlAgendaModule, PatientFollowupModule } from "./MedicalModules.tsx";
import { RequiredGradeModule, StudyBlocksModule, StudyLoadModule } from "./AcademicModules.tsx";
import { CaseFileModule, HearingPrepModule, JudicialTermsModule } from "./JudicialModules.tsx";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Calculation, DeadlineUnit, Item } from "@orbit/shared";
import { deadlineRequest } from "./deadlineRequest.ts";
import { saveDeadline } from "./saveDeadline.ts";
import { OrbitApiClient } from "../assistant/api.ts";
import { AgendaList, Button, DayPlan, DeadlineCard, DeadlineExplanation, DeadlineSummary, Input, Select, useToast, type PlanBlock } from "@orbit/ui";
import { ApiError, createClient } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { EmptyBlock, ViewHeader } from "../components/States.tsx";
import { ItemForm } from "../components/ItemSheet.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { buildToday } from "../lib/today.ts";
import { ruleName } from "../lib/rule-names.ts";
import { maskNames } from "../lib/trade-modules.ts";
import { t } from "../i18n.ts";
import { CalendarView } from "../views/CalendarView.tsx";
import { InboxView } from "../views/InboxView.tsx";
import { KanbanView } from "../views/KanbanView.tsx";
import { ListView } from "../views/ListView.tsx";
import { ProjectsView } from "../views/ProjectsView.tsx";
import { AgentsModule } from "./AgentsModule.tsx";
import { WorkflowsModule } from "../assistant/WorkflowsModule.tsx";
import { NewItemAction, useBoard } from "./BoardContext.tsx";
import { EntityModule, MatrixModule, SemaphoreModule, TradeCalcModule, WeekModule } from "./TradeModules.tsx";
import type { PanelParams } from "./sections.ts";

/** Block status back to the item status that stores it (see `blockStatus` in `lib/today.ts`). */
const STATUS_FOR = { suggested: "backlog", accepted: "todo", dismissed: "cancelled" } as const;

export function useTodayModel(scope?: { spaceId?: string; projectId?: string }) {
  const { items, projects, profile, today } = useOrbit();
  return useMemo(() => {
    const scoped = items.filter((i) => (!scope?.spaceId || i.space_id === scope.spaceId) && (!scope?.projectId || i.project_id === scope.projectId));
    return buildToday(scoped, maskNames(projects, profile?.vocabulary.project ?? ""), today, profile?.vocabulary.event);
  }, [items, projects, today, profile, scope?.spaceId, scope?.projectId]);
}

export function DueModule({ spaceId, projectId, compact = false }: { spaceId?: string; projectId?: string; compact?: boolean }) {
  const model = useTodayModel({ spaceId, projectId });
  const [expanded, setExpanded] = useState(false);
  const { loadCalculation } = useOrbit();
  const { selectedId, openItem } = useBoard();
  const { items } = useOrbit();
  if (model.deadlines.length === 0) {
    return <EmptyBlock title={t("state.empty.due.title")} body={t("state.empty.due.body")} action={<NewItemAction defaults={{ spaceId, projectId }} />} />;
  }
  return (
    <div className="flex flex-col gap-2">
      {(compact && !expanded ? model.deadlines.slice(0, 3) : model.deadlines).map((d) => (
        <DeadlineCard
          key={d.id}
          compact={compact}
          deadline={{ ...d, calculation: undefined }}
          selected={selectedId === d.id}
          onSelect={() => openItem(items.find((i) => i.id === d.id) ?? null)}
          loadCalculation={loadCalculation}
        />
      ))}
      {compact && model.deadlines.length > 3 && (
        <Button variant="link" size="sm" className="self-start" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? t("board.showLess") : t("board.showMore").replace("{n}", String(model.deadlines.length - 3))}
        </Button>
      )}
    </div>
  );
}

export function PlanModule({ compact = false }: { compact?: boolean }) {
  const model = useTodayModel();
  const { moveItem } = useOrbit();
  const toast = useToast();
  const onChange = (blocks: PlanBlock[]) => {
    const changed = blocks.find((b) => model.plan.find((p) => p.id === b.id)?.status !== b.status);
    if (changed) moveItem(changed.id, STATUS_FOR[changed.status]).catch(() => toast(t("toast.failed"), "error"));
  };
  return (
    <DayPlan
      compact={compact}
      blocks={model.plan}
      onAccept={(id) => onChange(model.plan.map((b) => (b.id === id ? { ...b, status: "accepted" } : b)))}
      onMove={(id) => onChange(model.plan.map((b) => (b.id === id ? { ...b, status: "suggested" } : b)))}
      onDismiss={(id) => onChange(model.plan.map((b) => (b.id === id ? { ...b, status: "dismissed" } : b)))}
    />
  );
}

function AgendaModule() {
  const model = useTodayModel();
  return <AgendaList events={model.agenda} />;
}

function DetailModule({ active }: { active: boolean }) {
  const { items } = useOrbit();
  const { selectedId, sheetItemId, select } = useBoard();
  const known = items.find((i) => i.id === selectedId) ?? null;
  // Items outside the profile's spaces (the agent team's tasks) are fetched on demand.
  const [fetched, setFetched] = useState<Item | null>(null);
  useEffect(() => {
    if (!active) return;
    // Keep the same form mounted while refreshing an external item after unfolding.
    setFetched(previous => previous?.id === selectedId ? previous : null);
    if (!selectedId || known || sheetItemId === selectedId) return;
    let alive = true;
    resolveApiConfig()
      .then((cfg) => alive ? createClient(cfg).getItem(selectedId) : undefined)
      .then((r) => alive && r && setFetched(r.item))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [selectedId, known, sheetItemId, active]);
  if (selectedId && selectedId === sheetItemId) return <p className="text-sm text-muted-foreground">{t("item.editing")}</p>;
  const item = known ?? (fetched?.id === selectedId ? fetched : null);
  if (!item) return <EmptyBlock title="Elige un elemento" body="Haz clic en una tarjeta, una fila o un evento y su ficha se abre aquí." />;
  return <ItemForm key={item.id} item={item} inline onDone={() => select(null)} />;
}

const UNITS: DeadlineUnit[] = ["business_days", "calendar_days", "months"];
const UNIT_LABEL: Record<DeadlineUnit, string> = { business_days: "Días hábiles", calendar_days: "Días calendario", months: "Meses" };

/** Deadline calculator over `POST /api/deadlines/calculate`: the same explanation as "Ver cálculo". */
function CalculatorModule({ boardSpaceId }: { boardSpaceId?: string | null }) {
  const { today, profile, spaces, createItem, reload } = useOrbit();
  const toast = useToast();
  const pending = useRef(false);
  const [title, setTitle] = useState("");
  const [chosenSpace, setChosenSpace] = useState("");
  const spaceId = spaces.find((space) => space.id === (chosenSpace || boardSpaceId))?.id ?? spaces[0]?.id ?? "";
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ id: string; linked: boolean } | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [start, setStart] = useState(today);
  const [amount, setAmount] = useState("3");
  const [unit, setUnit] = useState<DeadlineUnit>("business_days");
  const [ruleId, setRuleId] = useState("");
  const [state, setState] = useState<{ kind: "idle" } | { kind: "busy" } | { kind: "error"; message: string } | { kind: "ready"; calc: Calculation }>({ kind: "idle" });
  const partial = !!saved && !saved.linked;
  const locked = state.kind === "busy" || saving || partial;

  function resetCalculation() {
    setState({ kind: "idle" });
    setTitle("");
    setSaved(null);
    setSaveError(false);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending.current || partial) return;
    const request = deadlineRequest(start, amount, unit, ruleId);
    if (!request) {
      setState({ kind: "error", message: ruleId ? "Revisa la fecha." : "Revisa la fecha y la cantidad." });
      return;
    }
    pending.current = true;
    setSaved(null);
    setSaveError(false);
    setState({ kind: "busy" });
    try {
      const result = await createClient(await resolveApiConfig()).calculateDeadline(request);
      setState({ kind: "ready", calc: { id: "", item_id: "", request, result, computed_at: new Date().toISOString() } });
    } catch (err) {
      setState({ kind: "error", message: err instanceof ApiError && err.status !== 0 ? err.message : "No se pudo calcular el término." });
    } finally {
      pending.current = false;
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (pending.current || state.kind !== "ready" || saved?.linked || !title.trim() || !spaceId) return;
    pending.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      const api = new OrbitApiClient(await resolveApiConfig());
      const result = await saveDeadline({
        createItem,
        reload,
        calculateItemDeadline: (id, request) => api.calculateItemDeadline(id, request),
      }, state.calc, title, spaceId, saved?.id);
      setSaved(result);
      if (result.linked) {
        const date = new Date(state.calc.result.due_date).toLocaleDateString("es-CO", { dateStyle: "long", timeZone: "UTC" });
        toast(t("calculator.saved").replace("{date}", date));
      }
    } catch {
      setSaveError(true);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={submit} onChange={() => { if (!locked) setState({ kind: "idle" }); }} className="grid grid-cols-2 gap-2" noValidate>
        <label className="flex flex-col gap-1 text-xs">
          <span className="label-mono">Desde</span>
          <Input type="date" disabled={locked} value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="label-mono">Cantidad</span>
          <Input inputMode="numeric" disabled={locked || !!ruleId} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="label-mono">Unidad</span>
          <Select disabled={locked || !!ruleId} value={unit} onChange={(e) => setUnit(e.target.value as DeadlineUnit)}>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {UNIT_LABEL[u]}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="label-mono">Regla</span>
          <Select disabled={locked} value={ruleId} onChange={(e) => setRuleId(e.target.value)}>
            <option value="">Conteo simple</option>
            {(profile?.rule_ids ?? []).map((r) => (
              <option key={r} value={r}>
                {ruleName(r)}
              </option>
            ))}
          </Select>
        </label>
        <div className="col-span-2">
          <Button variant="accent" type="submit" size="sm" disabled={locked || (state.kind === "ready" && !!saved)}>
            Calcular
          </Button>
        </div>
      </form>
      {state.kind === "error" ? (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      ) : null}
      {state.kind === "ready" ? (
        <>
          <DeadlineSummary calc={state.calc} labels={{ due: t("calculator.due"), counted: t("calculator.counted"), from: t("calculator.from") }} />
          <form onSubmit={save} className="flex flex-col gap-2 border-t border-border pt-3">
            <label className="flex flex-col gap-1 text-xs">
              <span className="label-mono">{t("calculator.title")}</span>
              <Input required value={title} disabled={saving || !!saved} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="label-mono">{t("calculator.space")}</span>
              <Select value={spaceId} disabled={saving || !!saved || !spaces.length} onChange={(e) => setChosenSpace(e.target.value)}>
                {spaces.map((space) => <option key={space.id} value={space.id}>{space.name}</option>)}
              </Select>
            </label>
            {!spaceId && <p className="text-sm text-muted-foreground">{t("calculator.noSpace")}</p>}
            {partial && <p role="alert" className="text-sm text-warn">{t("calculator.partial")}</p>}
            {saveError && !saved && <p role="alert" className="text-sm text-danger">{t("calculator.failed")}</p>}
            {!saved?.linked && (
              <Button variant="accent" type="submit" size="sm" disabled={saving || !title.trim() || !spaceId}>
                {saving ? t("calculator.saving") : partial ? t("calculator.retry") : t("action.save")}
              </Button>
            )}
            {saved && (
              <Button variant={partial ? "ghost" : "accent"} type="button" size="sm" disabled={saving} onClick={resetCalculation}>
                {partial ? t("calculator.leave") : t("calculator.new")}
              </Button>
            )}
          </form>
          <details>
            <summary className="cursor-pointer rounded-control py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-brand">
              {t("calculator.details")}
            </summary>
            <DeadlineExplanation calc={state.calc} detailsOnly />
          </details>
        </>
      ) : null}
    </div>
  );
}

/** One renderer for every module: dockview panels all use it and pick by `params.module`. */
export function ModuleBody({ params, boardSpaceId, active }: { params: PanelParams; boardSpaceId?: string | null; active: boolean }) {
  const { openItem, openModule, focusQuestionId } = useBoard();
  const [projectFilter, setProjectFilter] = useState<string | null>(params.projectId ?? null);

  switch (params.module) {
    case "due":
      return <DueModule spaceId={params.spaceId} projectId={params.projectId} />;
    case "plan":
      return <PlanModule />;
    case "agenda":
      return <AgendaModule />;
    case "kanban":
      return <KanbanView spaceId={params.spaceId ?? null} projectId={params.projectId ?? null} onOpenItem={openItem} />;
    case "list":
      return <ListView projectId={projectFilter} spaceId={params.spaceId ?? null} onClearProject={() => setProjectFilter(null)} onOpenItem={openItem} />;
    case "calendar":
      return <CalendarView onOpenItem={openItem} />;
    case "inbox":
      return <InboxView onOpenItem={openItem} />;
    case "projects":
      return <ProjectsView onOpenProject={(projectId) => openModule("list", { projectId })} />;
    case "detail":
      return <DetailModule active={active} />;
    case "calculator":
      return <CalculatorModule boardSpaceId={boardSpaceId} />;
    case "agents":
      return <AgentsModule questionId={focusQuestionId} active={active} />;
    case "entity":
      return <EntityModule projectId={params.projectId} />;
    case "semaphore":
      return <SemaphoreModule />;
    case "week":
      return <WeekModule />;
    case "matrix":
      return <MatrixModule />;
    case "tradecalc":
      return <TradeCalcModule />;
    case "judicial-terms":
      return <JudicialTermsModule />;
    case "case-file":
      return <CaseFileModule />;
    case "hearing-prep":
      return <HearingPrepModule />;
    case "study-load":
      return <StudyLoadModule />;
    case "study-blocks":
      return <StudyBlocksModule />;
    case "required-grade":
      return <RequiredGradeModule />;
    case "dian-calendar":
      return <DianCalendarModule />;
    case "client-status":
      return <ClientStatusModule />;
    case "control-agenda":
      return <ControlAgendaModule />;
    case "patient-followup":
      return <PatientFollowupModule />;
    case "workflows":
      return <WorkflowsModule />;
    default:
      return <ViewHeader title="" />;
  }
}
