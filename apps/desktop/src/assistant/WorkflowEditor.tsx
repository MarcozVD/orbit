import { useState, type FormEvent } from "react";
import { Button, Input, Select } from "@orbit/ui";
import { Plus, X } from "lucide-react";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { ASSISTANT_TOOLS } from "./tools.ts";
import { parseDraft, type WorkflowDraft, type WorkflowStep } from "./workflows/model.ts";

const ACTIONS: Record<string, string> = {
  find_project: "Buscar un proyecto",
  list_spaces: "Buscar el espacio activo",
  create_item: "Crear una tarea o actuación",
  compute_deadline: "Calcular un vencimiento",
  schedule_block: "Reservar tiempo",
  schedule_reminder: "Programar un recordatorio",
  list_today: "Revisar el plan de hoy",
};

export function stepName(tool: string) {
  return ACTIONS[tool] ?? ASSISTANT_TOOLS.find((entry) => entry.name === tool)?.label ?? tool;
}

const LABELS: Record<string, string> = {
  query: "Nombre a buscar", title: "Título", space_id: "Espacio", kind: "Tipo",
  project_id: "Proyecto", due_date: "Fecha de vencimiento", description: "Detalle",
  estimated_minutes: "Duración en minutos", priority: "Prioridad", tags: "Etiquetas",
  start_date: "Fecha inicial", rule_id: "Regla", amount: "Cantidad", unit: "Unidad",
  calendar: "Calendario", starts_at: "Inicio", ends_at: "Fin", source_item_id: "Tarea relacionada",
  at: "Fecha y hora del aviso", in_minutes: "Minutos hasta el aviso",
};

const CHOICES: Record<string, string> = {
  task: "Tarea", event: "Evento", deadline: "Vencimiento", note: "Nota", milestone: "Hito",
  reminder: "Recordatorio", time_block: "Bloque de tiempo", low: "Baja", medium: "Media",
  high: "Alta", urgent: "Urgente", business_days: "Días hábiles", calendar_days: "Días calendario", months: "Meses",
};

interface Field {
  description?: string;
  type: string | string[];
  enum?: string[];
}

interface StepRow extends WorkflowStep {
  rowId: string;
}

const tools = ASSISTANT_TOOLS.filter((tool) => tool.name !== "run_workflow");
const makeRow = (tool: string, args: Record<string, unknown> = {}): StepRow => ({ rowId: crypto.randomUUID(), tool, args });

export function WorkflowEditor({ initial, onSave, onCancel }: {
  initial?: WorkflowDraft;
  onSave: (draft: WorkflowDraft) => void;
  onCancel: () => void;
}) {
  const { spaces, projects } = useOrbit();
  const [name, setName] = useState(initial?.name ?? "");
  const [trigger, setTrigger] = useState(initial?.trigger ?? "");
  const [steps, setSteps] = useState(() => initial?.steps.map(({ tool, args }) => makeRow(tool, args)) ?? [makeRow("schedule_reminder")]);
  const [error, setError] = useState("");

  function update(rowId: string, updateRow: (row: StepRow) => StepRow) {
    setSteps((rows) => rows.map((row) => row.rowId === rowId ? updateRow(row) : row));
  }

  function changeArg(rowId: string, key: string, raw: string, field: Field) {
    update(rowId, (row) => {
      const args = { ...row.args };
      if (!raw.trim()) delete args[key];
      else if (field.type.includes("integer")) args[key] = /^-?\d+$/.test(raw) ? Number(raw) : raw;
      else if (field.type === "array") args[key] = raw.split(",").map((value) => value.trim());
      else args[key] = raw;
      return { ...row, args };
    });
  }

  function save(event: FormEvent) {
    event.preventDefault();
    try {
      onSave(parseDraft({ name: name.trim(), trigger: trigger.trim() || name.trim(), steps: steps.map(({ tool, args }) => ({ tool, args })) }, ASSISTANT_TOOLS));
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : t("workflows.invalid");
      setError(message.replace(/ \([a-z_]+\): (?:args: )?/g, ". "));
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <label className="block space-y-1 text-sm">
        <span>{t("workflows.name")}</span>
        <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required />
      </label>
      <ol className="relative space-y-3 before:absolute before:bottom-4 before:left-[13px] before:top-4 before:w-px before:bg-border" aria-label={t("workflows.steps")}>
      <li className="relative flex gap-3">
        <span className="relative z-10 mt-2 flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-[11px] text-muted-foreground relief" aria-hidden>
          ●
        </span>
        <label className="block flex-1 space-y-1 rounded-card border border-border bg-surface-2 p-3 text-sm relief">
          <span className="text-[13px] font-medium">{t("workflows.when")}</span>
          <Input value={trigger} onChange={(event) => setTrigger(event.target.value)} maxLength={200} placeholder={name || t("workflows.optional")} aria-label={t("workflows.trigger")} />
          <span className="block text-xs text-muted-foreground">{t("workflows.trigger")}</span>
        </label>
      </li>
      {steps.map((step, index) => {
        const tool = tools.find((entry) => entry.name === step.tool);
        const fields = tool?.parameters.properties as Record<string, Field> | undefined;
        const required = tool?.parameters.required as string[] | undefined;
        return (
          <li key={step.rowId} className="relative flex gap-3" data-reveal>
          <span className="relative z-10 mt-2 flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-[12px] font-medium tabular-nums relief" aria-hidden>
            {index + 1}
          </span>
          <fieldset className="min-w-0 flex-1 space-y-2 rounded-card border border-border bg-surface-2 p-3 relief">
            <legend className="sr-only">Paso {index + 1}</legend>
            <p className="text-[13px] font-medium">{t("workflows.then")}</p>
            <div className="flex items-center gap-2">
              <Select aria-label={`Acción del paso ${index + 1}`} value={step.tool} onChange={(event) => update(step.rowId, (row) => ({ ...row, tool: event.target.value, args: {} }))}>
                {tools.map((option) => <option key={option.name} value={option.name}>{stepName(option.name)}</option>)}
              </Select>
              {steps.length > 1 && <Button type="button" variant="ghost" size="sm" aria-label={`${t("workflows.removeStep")} ${index + 1}`} onClick={() => setSteps((rows) => rows.filter((row) => row.rowId !== step.rowId))}><X /></Button>}
            </div>
            {Object.entries(fields ?? {}).map(([key, field]) => {
              const value = String(step.args[key] ?? "");
              const mandatory = required?.includes(key);
              const entityOptions = key === "space_id"
                ? [{ id: "{{space_id}}", name: "Usar el espacio de un paso anterior" }, ...spaces]
                : key === "project_id"
                  ? [{ id: "{{project_id}}", name: "Usar el proyecto de un paso anterior" }, ...projects]
                  : undefined;
              const choices = entityOptions ?? field.enum?.map((id) => ({ id, name: CHOICES[id] ?? id }));
              if (choices) {
                return (
                  <label key={key} className="block space-y-1 text-sm">
                    <span>{LABELS[key] ?? key}</span>
                    <Select value={value} required={mandatory} onChange={(event) => changeArg(step.rowId, key, event.target.value, field)}>
                      <option value="">{t("workflows.optional")}</option>
                      {value && !choices.some((choice) => choice.id === value) && <option value={value}>Valor guardado</option>}
                      {choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.name}</option>)}
                    </Select>
                  </label>
                );
              }
              return (
                <label key={key} className="block space-y-1 text-sm">
                  <span>{LABELS[key] ?? key}</span>
                  <Input value={value} required={mandatory} onChange={(event) => changeArg(step.rowId, key, event.target.value, field)} />
                  {field.description && <span className="block text-xs text-muted-foreground">{field.description}</span>}
                </label>
              );
            })}
          </fieldset>
          </li>
        );
      })}
      </ol>
      <Button type="button" variant="outline" disabled={steps.length >= 12} onClick={() => setSteps((rows) => [...rows, makeRow("schedule_reminder")])}><Plus />{t("workflows.addStep")}</Button>
      {error && <p role="alert" className="break-words text-sm text-danger">{error}</p>}
      <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-surface py-2">
        <Button type="button" variant="ghost" onClick={onCancel}>{t("workflows.cancel")}</Button>
        <Button type="submit" variant="accent">{t("workflows.save")}</Button>
      </div>
    </form>
  );
}
