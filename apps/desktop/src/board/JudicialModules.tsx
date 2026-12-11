import { useState } from "react";
import type { Item } from "@orbit/shared";
import { Badge, Select } from "@orbit/ui";
import { EmptyBlock } from "../components/States.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { clockOf, dayOf, dueLabel } from "../lib/dates.ts";
import { caseFile, hearingPreparation, judicialTerms, scheduledEvents } from "../lib/trade-engines.ts";
import { toneForDays } from "../lib/trade-modules.ts";
import { CalcButton, TradeItemLink } from "./TradeModules.tsx";

const STATE = { backlog: "Pendiente", todo: "Pendiente", in_progress: "En curso", blocked: "Bloqueado", done: "Hecho", cancelled: "Cancelado" };

function TermRow({ entry, today }: { entry: ReturnType<typeof judicialTerms>[number]; today: string }) {
  const { item, date, days } = entry;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border px-1 py-2">
      <div className="min-w-0">
        <TradeItemLink item={item} />
        <p className="px-2 text-xs text-muted-foreground">
          <time dateTime={date}>{date}</time> · {STATE[item.status]}
          {!item.calculation_id ? " · Sin cálculo guardado" : ""}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {item.status !== "done" ? <Badge variant={toneForDays(days)}>{dueLabel(date, today)}</Badge> : null}
        {item.calculation_id ? <CalcButton itemId={item.id} title={item.title} /> : null}
      </div>
    </li>
  );
}

export function JudicialTermsModule() {
  const { items, projects, today } = useOrbit();
  const rows = judicialTerms(items, today);
  if (rows.length === 0) return <EmptyBlock title="Sin términos registrados" body="Calcula un término o registra su fecha para verlo junto a los demás del proceso." />;
  const groups = new Map<string | null, typeof rows>();
  for (const entry of rows) {
    const id = entry.item.project_id;
    const group = groups.get(id);
    if (group) group.push(entry);
    else groups.set(id, [entry]);
  }
  const names = new Map(projects.map((project) => [project.id, project.name]));
  return (
    <div className="space-y-4">
      {[...groups].map(([projectId, entries]) => (
        <section key={projectId ?? "unassigned"}>
          <h3 className="px-2 text-sm font-semibold">{projectId ? names.get(projectId) ?? "Proceso sin nombre" : "Sin proceso asignado"}</h3>
          <ol>{entries.map((entry) => <TermRow key={entry.item.id} entry={entry} today={today} />)}</ol>
        </section>
      ))}
    </div>
  );
}

export function CaseFileModule() {
  const { items, projects, today } = useOrbit();
  const [id, setId] = useState("");
  const cases = projects.filter((project) => project.space_id === "space:procesos");
  const project = cases.find((entry) => entry.id === id) ?? cases[0];
  if (!project) return <EmptyBlock title="Sin procesos registrados" body="Crea un proceso para consultar sus actuaciones y su próximo término." />;
  const file = caseFile(items, project, today);
  return (
    <div className="space-y-4">
      <Select aria-label="Proceso" value={project.id} onChange={(event) => setId(event.target.value)}>
        {cases.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </Select>
      <section>
        <h3 className="text-sm font-semibold">Próximo término pendiente</h3>
        {file.next ? <ul><TermRow entry={file.next} today={today} /></ul> : <p className="mt-1 text-xs text-muted-foreground">Sin términos pendientes.</p>}
      </section>
      <section>
        <h3 className="text-sm font-semibold">Últimas actuaciones</h3>
        {file.activity.length ? (
          <ul>{file.activity.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-2 border-b border-border py-1">
              <TradeItemLink item={item} />
              <time className="px-2 text-xs text-muted-foreground" dateTime={item.updated_at}>{dayOf(item.updated_at)}</time>
            </li>
          ))}</ul>
        ) : <p className="mt-1 text-xs text-muted-foreground">Sin actuaciones registradas.</p>}
      </section>
    </div>
  );
}

export function HearingPrepModule() {
  const { items, today, updateItem } = useOrbit();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const hearings = scheduledEvents(items, today, "space:audiencias");
  async function toggle(task: Item) {
    setError(false);
    setSaving(true);
    try {
      await updateItem(task.id, { status: task.status === "done" ? "todo" : "done" });
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  async function link(hearing: Item, taskId: string) {
    if (!taskId) return;
    setError(false);
    setSaving(true);
    try {
      await updateItem(hearing.id, { depends_on: [...hearing.depends_on, taskId] });
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  if (!hearings.length) return <EmptyBlock title="Sin audiencias próximas" body="Las citas guardadas en Audiencias aparecen aquí con las tareas de preparación vinculadas." />;
  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="text-sm text-danger">No se pudo guardar el cambio. Intenta de nuevo.</p> : null}
      {hearings.map((hearing) => {
        const tasks = hearingPreparation(hearing, items);
        const eligible = items.filter((item) => item.kind === "task" && item.status !== "cancelled"
          && (hearing.project_id ? item.project_id === hearing.project_id : item.space_id === hearing.space_id && !item.project_id)
          && !hearing.depends_on.includes(item.id));
        return (
          <section className="border-b border-border pb-3" key={hearing.id}>
            <p className="text-xs text-muted-foreground">{dayOf(hearing.starts_at ?? "")} · {clockOf(hearing.starts_at ?? "")}</p>
            <TradeItemLink item={hearing} />
            {tasks.length ? (
              <ul className="space-y-2 pt-2">
                {tasks.map((task) => <li key={task.id}>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="size-4 accent-accent" checked={task.status === "done"} disabled={saving} onChange={() => void toggle(task)} />
                    {task.title}
                  </label>
                </li>)}
              </ul>
            ) : <p className="text-xs text-muted-foreground">Sin tareas de preparación vinculadas.</p>}
            {eligible.length ? <Select className="mt-2" aria-label={`Vincular tarea a ${hearing.title}`} value="" disabled={saving} onChange={(event) => void link(hearing, event.target.value)}>
              <option value="">Vincular tarea de preparación</option>
              {eligible.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
            </Select> : null}
          </section>
        );
      })}
    </div>
  );
}
