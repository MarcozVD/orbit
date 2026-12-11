import { useState } from "react";
import { Badge, Button } from "@orbit/ui";
import type { Item } from "@orbit/shared";
import { EmptyBlock } from "../components/States.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { clockOf, dayOf, dueLabel } from "../lib/dates.ts";
import { controlReminder, controlReminderTag, patientFollowup, scheduledEvents } from "../lib/trade-engines.ts";
import { initials } from "../lib/trade-modules.ts";

const PRIVACY = "Usa solo casos ficticios en la demo. Esta vista muestra iniciales y evita nombres, diagnósticos y notas clínicas en los avisos que programa.";

export function ControlAgendaModule() {
  const { items, projects, today, createItem } = useOrbit();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const visits = scheduledEvents(items, today, "space:agenda-medica");
  const names = new Map(projects.filter(({ space_id }) => space_id === "space:pacientes").map(({ id, name }) => [id, initials(name)]));
  async function schedule(visit: Item) {
    const { at } = controlReminder(visit, items, Date.now());
    if (!at || saving) return;
    setSaving(true);
    setError(false);
    try {
      await createItem({
        kind: "reminder", title: "Revisar la agenda de controles", status: "todo", space_id: "space:controles",
        project_id: null, starts_at: at, ends_at: null, due_date: null, description: null, calculation_id: null,
        assignee: null, estimated_minutes: null, priority: "medium", tags: [controlReminderTag(visit.id)],
        depends_on: [], recurrence: null, source: "manual",
      });
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{PRIVACY}</p>
      {error ? <p role="alert" className="text-sm text-danger">No se pudo programar el recordatorio. Intenta de nuevo.</p> : null}
      {visits.length ? <ul>
        {visits.map((visit) => {
          const { at, scheduled } = controlReminder(visit, items, Date.now());
          const name = visit.project_id ? names.get(visit.project_id) : null;
          return <li key={visit.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2">
            <div>
              <p className="text-sm font-medium">Control · {name || "Paciente sin asignar"}</p>
              <p className="text-xs text-muted-foreground">{dayOf(visit.starts_at ?? "")} · {clockOf(visit.starts_at ?? "")}</p>
            </div>
            {at ? <Button variant="outline" size="sm" disabled={saving} onClick={() => void schedule(visit)}>Avisar 15 min antes</Button>
              : <Badge variant={scheduled ? "ok" : "neutral"}>{scheduled ? "Recordatorio registrado" : "Sin margen para avisar"}</Badge>}
          </li>;
        })}
      </ul> : <EmptyBlock title="Sin controles próximos" body="Añade un control en Agenda médica para verlo aquí." />}
    </div>
  );
}

export function PatientFollowupModule() {
  const { items, projects, today, updateItem } = useOrbit();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const rows = patientFollowup(items, projects.filter(({ space_id }) => space_id === "space:pacientes"));
  async function complete(task: Item) {
    setSaving(true);
    setError(false);
    try {
      await updateItem(task.id, { status: "done" });
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{PRIVACY}</p>
      {error ? <p role="alert" className="text-sm text-danger">No se pudo completar el seguimiento.</p> : null}
      {rows.length ? rows.map(({ patient, pending, completed }) => (
        <section key={patient.id} className="border-b border-border py-2">
          <h3 className="text-sm font-semibold">{initials(patient.name) || "Paciente sin iniciales"}</h3>
          <p className="text-xs text-muted-foreground">{pending.length} pendientes · {completed} completados</p>
          <ul>
            {pending.map((item, index) => <li className="flex flex-wrap items-center justify-between gap-1 py-1 text-sm" key={item.id}>
              <span>Seguimiento {index + 1} · {item.due_date ? dueLabel(item.due_date, today) : "Sin fecha"}</span>
              <Button variant="outline" size="sm" disabled={saving} onClick={() => void complete(item)}>Completar</Button>
            </li>)}
          </ul>
        </section>
      )) : <EmptyBlock title="Sin seguimientos" body="Registra pacientes ficticios y sus tareas en Controles para ver el avance." />}
    </div>
  );
}
