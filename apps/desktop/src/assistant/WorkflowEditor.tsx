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
      <label className="block space-y-1 text-sm">
        <span>{t("workflows.trigger")}</span>
        <Input value={trigger} onChange={(event) => setTrigger(event.target.value)} maxLength={200} placeholder={name || t("workflows.optional")} />
      </label>
      {steps.map((step, index) => {
        const tool = tools.find((entry) => entry.name === step.tool);
        const fields = tool?.parameters.properties as Record<string, Field> | undefined;
        const required = tool?.parameters.required as string[] | undefined;
        return (
          <fieldset key={step.rowId} className="space-y-2 rounded-card border border-border p-3">
            <legend className="px-1 text-sm font-medium">Paso {index + 1}</legend>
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
        );
      })}
      <Button type="button" variant="outline" disabled={steps.length >= 12} onClick={() => setSteps((rows) => [...rows, makeRow("schedule_reminder")])}><Plus />{t("workflows.addStep")}</Button>
      {error && <p role="alert" className="break-words text-sm text-danger">{error}</p>}
      <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-surface py-2">
        <Button type="button" variant="ghost" onClick={onCancel}>{t("workflows.cancel")}</Button>
        <Button type="submit" variant="accent">{t("workflows.save")}</Button>
      </div>
    </form>
  );
}
