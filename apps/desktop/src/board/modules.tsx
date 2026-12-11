import { ClientStatusModule, DianCalendarModule } from "./AccountingModules.tsx";
import { ControlAgendaModule, PatientFollowupModule } from "./MedicalModules.tsx";
import { RequiredGradeModule, StudyBlocksModule, StudyLoadModule } from "./AcademicModules.tsx";
import { CaseFileModule, HearingPrepModule, JudicialTermsModule } from "./JudicialModules.tsx";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Calculation, DeadlineRequest, DeadlineUnit, Item } from "@orbit/shared";
import { AgendaList, Button, DayPlan, DeadlineCard, DeadlineExplanation, Input, Select, useToast, type PlanBlock } from "@orbit/ui";
import { ApiError, createClient } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { EmptyBlock, ViewHeader } from "../components/States.tsx";
import { ItemForm } from "../components/ItemSheet.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { buildToday } from "../lib/today.ts";
import { maskNames } from "../lib/trade-modules.ts";
import { t } from "../i18n.ts";
import { CalendarView } from "../views/CalendarView.tsx";
import { InboxView } from "../views/InboxView.tsx";
import { KanbanView } from "../views/KanbanView.tsx";
import { ListView } from "../views/ListView.tsx";
import { ProjectsView } from "../views/ProjectsView.tsx";
import { AgentsModule } from "./AgentsModule.tsx";
import { AssistantConversation } from "../shell/AssistantPanel.tsx";
import { WorkflowsModule } from "../assistant/WorkflowsModule.tsx";
import { useBoard } from "./BoardContext.tsx";
import { EntityModule, MatrixModule, SemaphoreModule, TradeCalcModule, WeekModule } from "./TradeModules.tsx";
import type { PanelParams } from "./sections.ts";

/** Block status back to the item status that stores it (see `blockStatus` in `lib/today.ts`). */
const STATUS_FOR = { suggested: "backlog", accepted: "todo", dismissed: "cancelled" } as const;

function useTodayModel(scope?: { spaceId?: string; projectId?: string }) {
  const { items, projects, profile, today } = useOrbit();
  return useMemo(() => {
    const scoped = items.filter((i) => (!scope?.spaceId || i.space_id === scope.spaceId) && (!scope?.projectId || i.project_id === scope.projectId));
    return buildToday(scoped, maskNames(projects, profile?.vocabulary.project ?? ""), today, profile?.vocabulary.event);
  }, [items, projects, today, profile, scope?.spaceId, scope?.projectId]);
}

export function DueModule({ spaceId, projectId }: { spaceId?: string; projectId?: string }) {
  const model = useTodayModel({ spaceId, projectId });
  const { loadCalculation } = useOrbit();
  const { selectedId, openItem } = useBoard();
  const { items } = useOrbit();
  if (model.deadlines.length === 0) return <EmptyBlock title="Nada vence pronto" body="Los vencimientos de los próximos días aparecen aquí con su cálculo." />;
  return (
    <div className="flex flex-col gap-2">
      {model.deadlines.map((d) => (
        <DeadlineCard
          key={d.id}
          deadline={{ ...d, calculation: undefined }}
          selected={selectedId === d.id}
          onSelect={() => openItem(items.find((i) => i.id === d.id) ?? null)}
          loadCalculation={loadCalculation}
        />
      ))}
    </div>
  );
}

export function PlanModule() {
  const model = useTodayModel();
  const { moveItem } = useOrbit();
  const toast = useToast();
  const onChange = (blocks: PlanBlock[]) => {
    const changed = blocks.find((b) => model.plan.find((p) => p.id === b.id)?.status !== b.status);
    if (changed) moveItem(changed.id, STATUS_FOR[changed.status]).catch(() => toast(t("toast.failed"), "error"));
  };
  return (
    <DayPlan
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

function DetailModule() {
  const { items } = useOrbit();
  const { selectedId, select } = useBoard();
  const known = items.find((i) => i.id === selectedId) ?? null;
  // Items outside the profile's spaces (the agent team's tasks) are fetched on demand.
  const [fetched, setFetched] = useState<Item | null>(null);
  useEffect(() => {
    setFetched(null);
    if (!selectedId || known) return;
    let alive = true;
    resolveApiConfig()
      .then((cfg) => createClient(cfg).getItem(selectedId))
      .then((r) => alive && setFetched(r.item))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [selectedId, known]);
  const item = known ?? (fetched?.id === selectedId ? fetched : null);
  if (!item) return <EmptyBlock title="Elige un elemento" body="Haz clic en una tarjeta, una fila o un evento y su ficha se abre aquí." />;
  return <ItemForm key={item.id} item={item} onDone={() => select(null)} />;
}

const UNITS: DeadlineUnit[] = ["business_days", "calendar_days", "months"];
const UNIT_LABEL: Record<DeadlineUnit, string> = { business_days: "Días hábiles", calendar_days: "Días calendario", months: "Meses" };

/** Deadline calculator over `POST /api/deadlines/calculate`: the same explanation as "Ver cálculo". */
function CalculatorModule() {
  const { today, profile } = useOrbit();
  const [start, setStart] = useState(today);
  const [amount, setAmount] = useState("3");
  const [unit, setUnit] = useState<DeadlineUnit>("business_days");
  const [ruleId, setRuleId] = useState("");
  const [state, setState] = useState<{ kind: "idle" } | { kind: "busy" } | { kind: "error"; message: string } | { kind: "ready"; calc: Calculation }>({ kind: "idle" });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    if (!start || !Number.isInteger(n) || n <= 0) {
      setState({ kind: "error", message: "Revisa la fecha y la cantidad." });
      return;
    }
    const request: DeadlineRequest = { start_date: start, amount: n, unit, calendar: "co-judicial", rule_id: ruleId || null };
    setState({ kind: "busy" });
    try {
      const result = await createClient(await resolveApiConfig()).calculateDeadline(request);
      setState({ kind: "ready", calc: { id: "", item_id: "", request, result, computed_at: new Date().toISOString() } });
    } catch (err) {
      setState({ kind: "error", message: err instanceof ApiError && err.status !== 0 ? err.message : "No se pudo calcular el término." });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={submit} className="grid grid-cols-2 gap-2" noValidate>
        <label className="flex flex-col gap-1 text-xs">
          <span className="label-mono">Desde</span>
          <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="label-mono">Cantidad</span>
          <Input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="label-mono">Unidad</span>
          <Select value={unit} onChange={(e) => setUnit(e.target.value as DeadlineUnit)}>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {UNIT_LABEL[u]}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="label-mono">Regla</span>
          <Select value={ruleId} onChange={(e) => setRuleId(e.target.value)}>
            <option value="">Conteo simple</option>
            {(profile?.rule_ids ?? []).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </label>
        <div className="col-span-2">
          <Button variant="accent" type="submit" size="sm" disabled={state.kind === "busy"}>
            Calcular
          </Button>
        </div>
      </form>
      {state.kind === "error" ? (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      ) : null}
      {state.kind === "ready" ? <DeadlineExplanation calc={state.calc} /> : null}
    </div>
  );
}

/** One renderer for every module: dockview panels all use it and pick by `params.module`. */
export function ModuleBody({ params }: { params: PanelParams }) {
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
      return <DetailModule />;
    case "calculator":
      return <CalculatorModule />;
    case "agents":
      return <AgentsModule questionId={focusQuestionId} />;
    case "chat":
      return <AssistantConversation variant="module" dark={false} />;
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
