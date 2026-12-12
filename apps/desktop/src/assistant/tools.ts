/**
 * The assistant's tools. Each one validates its arguments with zod before acting (L4.2) and
 * talks only to the local API — nothing here runs a shell command or touches the filesystem
 * (L4.5).
 *
 * The step-3 demo chain is: `find_project` → `compute_deadline` → `create_item` (carrying the
 * computed date) → `schedule_block` → `schedule_reminder` (an item that `crates/notify`
 * delivers as an Orbit desktop notice at its time).
 */

import type { DeadlineRequest } from "@orbit/shared";
import { reminderWindowProblem } from "./reminder-window.ts";
import { z } from "zod";

import type { AssistantApi, CreateItemPayload } from "./api.ts";
import {
  computeDeadlineArgs,
  createItemArgs,
  findProjectArgs,
  listTodayArgs,
  navigateArgs,
  planBlocksArgs,
  runWorkflowArgs,
  scheduleBlockArgs,
  scheduleReminderArgs,
} from "./schemas.ts";
import { requestNavigation } from "./navigation.ts";
import { localDay, planWork } from "./planning.ts";
import { snapDueDate, withinDays } from "./dates.ts";
import type { AssistantArtifacts, ToolDefinition } from "./types.ts";
import { missingVariables, variablesIn } from "./workflows/model.ts";
import type { WorkflowStore } from "./workflows/store.ts";

/** What a tool receives. `artifacts` is mutated so the UI can refresh the right views. */
export interface ToolContext {
  api: AssistantApi;
  artifacts: AssistantArtifacts;
  /** Injectable clock so tests are deterministic. */
  now: () => Date;
  /** The person's request, so relative dates can be resolved here and not by the model (H97). */
  prompt?: string;
  /** Saved workflows of the active profile (T24); absent in tests that do not need them. */
  workflows?: WorkflowStore;
  /** Set by the app only after the person presses the "Ejecutar" button (T24b). */
  confirmed?: boolean;
}

/** One tool: JSON schema for the model, zod schema for us, and the action. */
export interface AssistantTool {
  name: string;
  /** Short Spanish label for the timeline. */
  label: string;
  description: string;
  parameters: Record<string, unknown>;
  schema: z.ZodType;
  /** True when the tool writes: creates, moves, deletes or schedules (T30). Required on purpose. */
  mutates: boolean;
  run(rawArgs: unknown, context: ToolContext): Promise<unknown>;
}

/** Strips accents and case so "Pérez" matches "perez" and vice versa. */
function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** `YYYY-MM-DD` of a local date. */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** `HH:MM` of a local time, for the system prompt. */
export function formatLocalTime(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** RFC 3339 with the local offset, e.g. `2026-12-10T09:00:00-05:00`. */
export function formatLocalTimestamp(date: Date): string {
  const pad = (value: number) => String(Math.trunc(value)).padStart(2, "0");
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  const absolute = Math.abs(offset);
  return [
    `${formatLocalDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`,
    `${sign}${pad(absolute / 60)}:${pad(absolute % 60)}`,
  ].join("");
}

const findProject: AssistantTool = {
  name: "find_project",
  mutates: false,
  label: "Buscando el proceso o proyecto",
  description:
    "Busca un proceso, proyecto o materia por su nombre. Devuelve id, nombre y espacio.",
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", description: "Nombre o parte del nombre." },
    },
    required: ["query"],
    additionalProperties: false,
  },
  schema: findProjectArgs,
  async run(rawArgs, context) {
    const args = findProjectArgs.parse(rawArgs);
    const projects = await context.api.listProjects();
    const needle = normalizeText(args.query);
    const matches = projects.filter((project) => normalizeText(project.name).includes(needle));

    if (matches.length > 0) {
      context.artifacts.projectId = matches[0].id;
      context.artifacts.spaceId = matches[0].space_id;
    }

    return {
      count: matches.length,
      matches: matches.map((project) => ({
        id: project.id,
        name: project.name,
        space_id: project.space_id,
      })),
    };
  },
};

const createItem: AssistantTool = {
  name: "create_item",
  mutates: true,
  label: "Creando la actuación",
  description:
    "Crea una actuación, entrega o tarea. Si ya calculaste un vencimiento, la fecha se adjunta sola.",
  parameters: {
    type: "object",
    properties: {
      title: { type: "string" },
      space_id: { type: "string", description: "Espacio donde vive." },
      kind: { type: "string", enum: ["task", "event", "deadline", "note", "milestone", "reminder", "time_block"] },
      project_id: { type: ["string", "null"] },
      due_date: { type: ["string", "null"], description: "AAAA-MM-DD." },
    },
    required: ["title", "space_id"],
    additionalProperties: false,
  },
  schema: createItemArgs,
  async run(rawArgs, context) {
    const args = createItemArgs.parse(rawArgs);
    const modelDate = args.due_date ?? null;
    const calculated = context.artifacts.calculation?.due_date ?? null;
    const stated = modelDate ?? calculated;
    // H97: only the model's own arithmetic is corrected. When the date comes from the deadline
    // engine (or the model repeated it unchanged) it is a legal term and must not be snapped.
    const dueDate =
      stated === null
        ? null
        : modelDate !== null && modelDate !== calculated
          ? snapDueDate(args.title, modelDate, context.prompt ?? "", context.now())
          : stated;

    // H97: the same pendiente must not be created twice when the model repeats the call with a
    // slightly different date. What this run already wrote wins; then a persisted item with the
    // same title and space within three days counts as the same commitment.
    // HUECO: the match is exact after normalizing case and spaces, so two genuinely different
    // commitments with the same title in the same space merge. Acceptable for the demo data.
    const already = context.artifacts.createdItems?.find(
      (item) =>
        normalizeText(item.title) === normalizeText(args.title) && item.space_id === args.space_id,
    );
    const existing =
      already ??
      (context.api.listItems ? await context.api.listItems({}) : []).find(
        (item) =>
          normalizeText(item.title) === normalizeText(args.title) &&
          (item.space_id ?? args.space_id) === args.space_id &&
          (dueDate === null
            ? !item.due_date
            : item.due_date != null && withinDays(item.due_date, dueDate, 3)),
      );
    if (existing) {
      context.artifacts.itemId = existing.id;
      context.artifacts.itemTitle = existing.title;
      context.artifacts.spaceId = existing.space_id ?? args.space_id;
      return {
        item_id: existing.id,
        title: existing.title,
        due_date: existing.due_date,
        spoken: `«${existing.title}» ya estaba; no lo dupliqué`,
        created: false,
      };
    }

    const payload: CreateItemPayload = {
      kind: args.kind ?? "task",
      title: args.title,
      description: args.description ?? null,
      status: "todo",
      space_id: args.space_id,
      project_id: args.project_id ?? context.artifacts.projectId ?? null,
      assignee: null,
      starts_at: null,
      ends_at: null,
      due_date: dueDate,
      // HUECO: only the per-item route returns a persisted Calculation id; when the deadline is
      // computed before the item exists there is no id yet, so it stays null until T2 offers one.
      calculation_id: context.artifacts.calculationId ?? null,
      estimated_minutes: args.estimated_minutes ?? null,
      priority: args.priority ?? "medium",
      tags: args.tags ?? [],
      depends_on: [],
      recurrence: null,
      source: "assistant",
    };

    const item = await context.api.createItem(payload);
    context.artifacts.itemId = item.id;
    context.artifacts.itemTitle = item.title;
    context.artifacts.spaceId = payload.space_id;
    const written = context.artifacts.createdItems ?? [];
    written.push({
      id: item.id,
      title: item.title,
      space_id: payload.space_id,
      due_date: item.due_date ?? dueDate,
    });
    context.artifacts.createdItems = written;

    return {
      item_id: item.id,
      title: item.title,
      due_date: dueDate,
      spoken: `Creé «${item.title}»`,
    };
  },
};

const computeDeadline: AssistantTool = {
  name: "compute_deadline",
  mutates: true,
  label: "Calculando el vencimiento",
  description:
    "Calcula un vencimiento con las reglas de la profesión (p. ej. reposición art. 318 CGP). Devuelve fecha y explicación.",
  parameters: {
    type: "object",
    properties: {
      start_date: { type: "string", description: "AAAA-MM-DD." },
      rule_id: { type: "string", description: "p. ej. co.cgp.318.reposicion" },
      amount: { type: "integer" },
      unit: { type: "string", enum: ["business_days", "calendar_days", "months"] },
    },
    required: ["start_date"],
    additionalProperties: false,
  },
  schema: computeDeadlineArgs,
  async run(rawArgs, context) {
    const args = computeDeadlineArgs.parse(rawArgs);
    const request: DeadlineRequest = {
      calendar: args.calendar ?? "co-judicial",
      rule_id: args.rule_id ?? null,
      // A named rule resolves its own amount/unit (D40): sending made-up values would make the
      // engine answer RuleMismatch (422). Only forward what the model actually provided.
      ...args,
    };

    // When the item already exists, the per-item route persists the Calculation, writes
    // `Item.calculation_id` and emits `deadline.computed` + `item.updated` (contract §3).
    if (context.artifacts.itemId && context.api.calculateItemDeadline) {
      const persisted = await context.api.calculateItemDeadline(context.artifacts.itemId, request);
      context.artifacts.calculation = persisted.result;
      context.artifacts.calculationId = persisted.calculation.id;
      return {
        due_date: persisted.result.due_date,
        explanation_es: persisted.result.explanation_es,
        rule: persisted.result.rule,
        excluded_days: persisted.result.excluded_days.length,
        attached_to_item: persisted.calculation.item_id,
      };
    }

    // Otherwise (no item yet, or an API without the per-item route) use the pure calculator and
    // attach the date to the item afterwards, if any.
    const result = await context.api.calculateDeadline(request);
    context.artifacts.calculation = result;

    if (context.artifacts.itemId) {
      await context.api.updateItem(context.artifacts.itemId, { due_date: result.due_date });
    }

    return {
      due_date: result.due_date,
      explanation_es: result.explanation_es,
      rule: result.rule,
      excluded_days: result.excluded_days.length,
    };
  },
};

const scheduleBlock: AssistantTool = {
  name: "schedule_block",
  mutates: true,
  label: "Reservando el bloque de trabajo",
  description:
    "Reserva un bloque (time_block) para trabajar antes del vencimiento. Inicio y fin en ISO 8601 con zona.",
  parameters: {
    type: "object",
    properties: {
      starts_at: { type: "string", description: "ISO 8601, p. ej. 2026-12-10T09:00:00-05:00." },
      ends_at: { type: "string", description: "ISO 8601." },
      title: { type: "string" },
      space_id: { type: "string", description: "Por defecto, el del proyecto." },
    },
    required: ["starts_at", "ends_at"],
    additionalProperties: false,
  },
  schema: scheduleBlockArgs,
  async run(rawArgs, context) {
    const args = scheduleBlockArgs.parse(rawArgs);
    const spaceId = args.space_id ?? context.artifacts.spaceId;
    if (!spaceId) {
      throw new Error(
        "No sé en qué espacio va el bloque. Dime el proceso o proyecto primero.",
      );
    }

    const payload: CreateItemPayload = {
      kind: "time_block",
      title: args.title ?? "Trabajo en el vencimiento",
      description: null,
      status: "todo",
      space_id: spaceId,
      project_id: args.project_id ?? context.artifacts.projectId ?? null,
      assignee: null,
      starts_at: args.starts_at,
      ends_at: args.ends_at,
      due_date: null,
      calculation_id: null,
      estimated_minutes: null,
      priority: "high",
      tags: [],
      depends_on: [],
      recurrence: null,
      source: "assistant",
    };

    const item = await context.api.createItem(payload);
    context.artifacts.blockId = item.id;
    context.artifacts.spaceId = spaceId;

    return {
      block_id: item.id,
      starts_at: args.starts_at,
      ends_at: args.ends_at,
      spoken: "Aparté un bloque en tu calendario",
    };
  },
};

/** The local 09:00 of the day before `dueDate`, if the reminder window still allows it. */
function deadlineReminderAt(dueDate: string, now: Date): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate);
  if (!match) return null;
  const at = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) - 1, 9, 0, 0);
  return reminderWindowProblem(at, now) ? null : at;
}

/**
 * The notice of a legal term (T66): when a deadline was computed and the item exists but the
 * model forgot `schedule_reminder`, the app schedules it the day before at 09:00. A reminder the
 * model scheduled itself wins (`reminderId` is already set). Returns what it wrote, or `null`
 * when there is nothing to schedule; a failed write never breaks the run.
 */
export async function ensureDeadlineReminder(
  context: ToolContext,
): Promise<{ id: string; at: string; spoken: string } | null> {
  const due = context.artifacts.calculation?.due_date;
  if (!due || !context.artifacts.itemId || context.artifacts.reminderId) return null;
  const now = context.now();
  const at = deadlineReminderAt(due, now);
  if (!at) return null;
  const spaceId =
    context.artifacts.spaceId ??
    (context.api.listSpaces ? (await context.api.listSpaces())[0]?.id : undefined);
  if (!spaceId) return null;
  const startsAt = formatLocalTimestamp(at);
  const payload: CreateItemPayload = {
    kind: "reminder",
    title: `Vence: ${context.artifacts.itemTitle ?? "el vencimiento"}`,
    description: null,
    status: "todo",
    space_id: spaceId,
    project_id: context.artifacts.projectId ?? null,
    assignee: null,
    starts_at: startsAt,
    ends_at: null,
    due_date: null,
    calculation_id: null,
    estimated_minutes: null,
    priority: "medium",
    tags: [],
    depends_on: [],
    recurrence: null,
    source: "assistant",
  };
  try {
    const item = await context.api.createItem(payload);
    context.artifacts.reminderId = item.id;
    context.artifacts.reminderAt = startsAt;
    const day = `${String(at.getDate()).padStart(2, "0")}/${String(at.getMonth() + 1).padStart(2, "0")}`;
    return { id: item.id, at: startsAt, spoken: `Programé el aviso para el ${day}` };
  } catch {
    return null;
  }
}

const scheduleReminder: AssistantTool = {
  name: "schedule_reminder",
  mutates: true,
  label: "Programando el recordatorio",
  description:
    "Programa un recordatorio (aviso de escritorio). Usa in_minutes («en 2 minutos») o at (ISO 8601 con zona).",
  parameters: {
    type: "object",
    properties: {
      title: { type: "string", description: "De qué avisar." },
      at: { type: "string", description: "ISO 8601 con zona." },
      in_minutes: { type: "integer", description: "Minutos (1–1440)." },
    },
    required: ["title"],
    additionalProperties: false,
  },
  schema: scheduleReminderArgs,
  async run(rawArgs, context) {
    const args = scheduleReminderArgs.parse(rawArgs);
    const now = context.now();
    const at = args.at
      ? new Date(args.at)
      : new Date(now.getTime() + (args.in_minutes ?? 0) * 60_000);
    const problem = reminderWindowProblem(at, now);
    if (problem) throw new Error(problem);
    const startsAt = args.at ?? formatLocalTimestamp(at);
    // The same notice at the same minute is not stored twice (T66: the app may have scheduled it).
    if (
      context.artifacts.reminderId &&
      context.artifacts.reminderAt &&
      Math.abs(Date.parse(startsAt) - Date.parse(context.artifacts.reminderAt)) < 60_000
    ) {
      return {
        reminder_id: context.artifacts.reminderId,
        at: context.artifacts.reminderAt,
        created: false,
        spoken: "El recordatorio ya estaba; no lo dupliqué",
      };
    }
    const spaceId = await reminderSpace(context);

    const payload: CreateItemPayload = {
      kind: "reminder",
      title: args.title,
      description: null,
      status: "todo",
      space_id: spaceId,
      project_id: context.artifacts.projectId ?? null,
      assignee: null,
      starts_at: startsAt,
      ends_at: null,
      due_date: null,
      calculation_id: null,
      estimated_minutes: null,
      priority: "medium",
      tags: [],
      depends_on: [],
      recurrence: null,
      source: "assistant",
    };

    const item = await context.api.createItem(payload);
    context.artifacts.reminderId = item.id;
    context.artifacts.reminderAt = startsAt;
    return {
      reminder_id: item.id,
      at: startsAt,
      message: `Te aviso a las ${formatLocalTime(at)} con el aviso de escritorio de Orbit.`,
    };
  },
};

/** Resolves a space for the reminder: the project's first, otherwise the person's first space. */
async function reminderSpace(context: ToolContext): Promise<string> {
  if (context.artifacts.spaceId) return context.artifacts.spaceId;
  if (context.api.listSpaces) {
    const spaces = await context.api.listSpaces();
    if (spaces.length > 0) {
      context.artifacts.spaceId = spaces[0].id;
      return spaces[0].id;
    }
  }
  throw new Error("Necesito saber en qué espacio va el recordatorio. Dime el proceso o proyecto.");
}

const listSpaces: AssistantTool = {
  name: "list_spaces",
  mutates: false,
  label: "Buscando el espacio",
  description: "Lista los espacios (id y nombre) cuando falte el espacio.",
  parameters: { type: "object", properties: {}, additionalProperties: false },
  schema: z.strictObject({}),
  async run(_rawArgs, context) {
    if (!context.api.listSpaces) return { spaces: [] };
    const spaces = await context.api.listSpaces();
    return { spaces: spaces.map((space) => ({ id: space.id, name: space.name })) };
  },
};

const runWorkflow: AssistantTool = {
  name: "run_workflow",
  mutates: false,
  label: "Proponiendo el flujo",
  description:
    "Propone un flujo guardado; la app muestra «Ejecutar» y solo ese clic lo ejecuta. No ejecutes pasos tú.",
  parameters: {
    type: "object",
    properties: {
      workflow_id: { type: "string", description: "Id o nombre del flujo." },
      variables: { type: "object", description: "Valores de {{titulo}}, {{fecha}}…" },
    },
    required: ["workflow_id"],
    additionalProperties: false,
  },
  schema: runWorkflowArgs,
  async run(rawArgs, context) {
    const args = runWorkflowArgs.parse(rawArgs);
    const store = context.workflows;
    if (!store) throw new Error("En este perfil no hay flujos guardados.");
    const wanted = args.workflow_id.trim().toLowerCase();
    const workflow = store
      .find(args.workflow_id)
      ?? store.list().find((candidate) => candidate.name.toLowerCase() === wanted);
    if (!workflow) throw new Error("Ese flujo ya no existe. Abre Flujos para ver los guardados.");
    const variables = args.variables ?? {};

    // The model can never execute: this only prepares the card the person confirms (T24b).
    return {
      requires_confirmation: true,
      workflow: { id: workflow.id, name: workflow.name, trigger: workflow.trigger },
      steps: workflow.steps.map((step) => ({
        tool: step.tool,
        label: ASSISTANT_TOOLS.find((candidate) => candidate.name === step.tool)?.label ?? step.tool,
      })),
      variables: variablesIn(workflow.steps),
      values: variables,
      missing_variables: missingVariables(workflow.steps, variables),
      message: `«${workflow.name}» está listo: ${workflow.steps.length} pasos. La persona lo ejecuta desde la tarjeta.`,
    };
  },
};

const navigate: AssistantTool = {
  name: "navigate",
  mutates: false,
  label: "Cambiando de vista",
  description:
    "Abre otra parte de Orbit: calendario, espacio (con space_id), proyecto (con project_id), bandeja, agentes, configuracion o inicio. Añade item_id para resaltar algo.",
  parameters: {
    type: "object",
    properties: {
      view: {
        type: "string",
        enum: ["inicio", "calendario", "bandeja", "agentes", "espacio", "proyecto", "configuracion"],
      },
      space_id: { type: "string", description: "Con 'espacio'." },
      project_id: { type: "string", description: "Con 'proyecto'." },
      item_id: { type: "string", description: "Para resaltar." },
    },
    required: ["view"],
    additionalProperties: false,
  },
  schema: navigateArgs,
  async run(rawArgs, context) {
    const args = navigateArgs.parse(rawArgs);
    const goHome = () => {
      requestNavigation("home");
      return { section: "home", spoken: "No encontré esa parte de Orbit; volví al inicio." };
    };

    // Ids come from the model: only navigate to things that exist in the local store (L4.2).
    if (args.space_id) {
      const spaces = context.api.listSpaces ? await context.api.listSpaces() : [];
      if (!spaces.some((space) => space.id === args.space_id)) return goHome();
    }
    if (args.project_id) {
      const projects = await context.api.listProjects();
      if (!projects.some((project) => project.id === args.project_id)) return goHome();
    }
    if (args.item_id) {
      const items = await context.api.listItems({});
      if (!items.some((item) => item.id === args.item_id)) return goHome();
    }

    const target: Record<string, { section: string; spoken: string }> = {
      inicio: { section: "home", spoken: "Volví al inicio" },
      calendario: { section: "calendar", spoken: "Abrí tu calendario" },
      bandeja: { section: "inbox", spoken: "Abrí tu bandeja" },
      agentes: { section: "agents", spoken: "Abrí tus agentes" },
      configuracion: { section: "settings", spoken: "Abrí la configuración" },
      espacio: { section: `space:${args.space_id ?? ""}`, spoken: "Abrí tu tablero" },
      proyecto: { section: `project:${args.project_id ?? ""}`, spoken: "Abrí tu proyecto" },
    };
    const destination = target[args.view];
    if (!destination || destination.section.endsWith(":")) {
      throw new Error("Necesito saber qué parte de Orbit abrir.");
    }
    requestNavigation(destination.section, args.item_id);
    return { section: destination.section, spoken: args.spoken ?? destination.spoken };
  },
};

const planBlocks: AssistantTool = {
  name: "plan_blocks",
  mutates: true,
  label: "Armando el plan",
  description:
    "Reparte bloques de 1–2 h antes de una o más fechas, sin chocar con clases, eventos ni bloques, fuera de 22:00–07:00 y con tope diario. Úsala cuando haya varias horas de preparación o dos fechas; no crees esos bloques uno a uno.",
  parameters: {
    type: "object",
    properties: {
      commitments: {
        type: "array",
        description: "Fechas a preparar con sus horas.",
        items: {
          type: "object",
          properties: {
            title: { type: "string", description: "Qué preparar (parcial, entrega, audiencia…)." },
            due_date: { type: "string", description: "Fecha límite AAAA-MM-DD." },
            hours: { type: "number", description: "Horas, de 1 a 24." },
            space_id: { type: "string", description: "Espacio; si falta, el del contexto." },
            project_id: { type: ["string", "null"] },
          },
          required: ["title", "due_date", "hours"],
          additionalProperties: false,
        },
      },
      daily_max_hours: { type: "number", description: "Tope de horas nuevas por día; 4 máx." },
    },
    required: ["commitments"],
    additionalProperties: false,
  },
  schema: planBlocksArgs,
  async run(rawArgs, context) {
    const args = planBlocksArgs.parse(rawArgs);
    const now = context.now();

    // H97: resolve the weekday dates here, not in the model. «viernes»/«lunes» come from the
    // person's phrase and win over the model's date even when it named the wrong weekday (T66).
    const commitments = args.commitments.map((commitment) => ({
      ...commitment,
      due_date: snapDueDate(commitment.title, commitment.due_date, context.prompt ?? "", now),
    }));

    // A real date inside a sane horizon, before any IO: 9999-12-31 must never reach the planner.
    const today = localDay(formatLocalDate(now));
    for (const commitment of commitments) {
      const due = localDay(commitment.due_date);
      const days = Math.round((due.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
      if (Number.isNaN(due.getTime()) || days < -1 || days > 365) {
        throw new Error(
          `La fecha de «${commitment.title}» debe estar entre ayer y dentro de un año. No creé nada.`,
        );
      }
    }

    // Identical commitments are one plan, not duplicated blocks.
    const seen = new Set<string>();
    const inputs = commitments.filter((commitment) => {
      const key = `${normalizeText(commitment.title)}|${commitment.due_date}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const items = await context.api.listItems({});
    const spaces = context.api.listSpaces ? await context.api.listSpaces() : [];
    const projects = await context.api.listProjects();
    const defaultSpace = context.artifacts.spaceId ?? spaces[0]?.id ?? null;

    // Validate every id before writing anything: a bad id must not leave half a plan behind.
    const checked = inputs.map((input) => {
      const spaceId = input.space_id ?? defaultSpace;
      if (!spaceId || !spaces.some((space) => space.id === spaceId)) {
        throw new Error("Ese espacio no existe. Dime cuál de los tuyos y no creo nada.");
      }
      const projectId = input.project_id ?? context.artifacts.projectId ?? null;
      if (projectId && !projects.some((project) => project.id === projectId)) {
        throw new Error("Ese proyecto no existe. Dime cuál de los tuyos y no creo nada.");
      }
      if (input.item_id && !items.some((item) => item.id === input.item_id)) {
        throw new Error("Ese pendiente ya no existe. Vuelve a decirme la fecha y lo preparo.");
      }
      const existing = input.item_id
        ? items.find((item) => item.id === input.item_id)
        : items.find(
            (item) =>
              normalizeText(item.title) === normalizeText(input.title) && item.due_date === input.due_date,
          );
      return { input, spaceId, projectId, itemId: existing?.id ?? null };
    });

    // Plan first, then write: if the calendar has no room, the tool still knows what it did.
    const plan = planWork({
      commitments: checked.map((entry) => ({
        title: entry.input.title,
        due_date: entry.input.due_date,
        hours: entry.input.hours,
        space_id: entry.spaceId,
        project_id: entry.projectId,
      })),
      busy: items
        .filter((item) => item.starts_at && item.ends_at && item.status !== "cancelled")
        .map((item) => ({
          start: item.starts_at as string,
          end: item.ends_at as string,
          focused: item.kind === "time_block",
        })),
      now,
      dailyMaxMinutes: Math.round((args.daily_max_hours ?? 4) * 60),
      workStartHour: args.start_hour ?? 8,
      workEndHour: args.end_hour ?? 22,
    });

    const createdDeadlines: string[] = [];
    try {
      for (const entry of checked) {
        if (entry.itemId) continue;
        const item = await context.api.createItem({
          kind: "deadline",
          title: entry.input.title,
          description: null,
          status: "todo",
          space_id: entry.spaceId,
          project_id: entry.projectId,
          assignee: null,
          starts_at: null,
          ends_at: null,
          due_date: entry.input.due_date,
          calculation_id: null,
          estimated_minutes: null,
          priority: "high",
          tags: [],
          depends_on: [],
          recurrence: null,
          source: "assistant",
        });
        entry.itemId = item.id;
        createdDeadlines.push(item.title);
      }
    } catch {
      throw new Error(
        createdDeadlines.length > 0
          ? `Se crearon los pendientes ${createdDeadlines.map((title) => `«${title}»`).join(", ")}; fallé al crear el siguiente. Revisa tu lista.`
          : "No pude crear los pendientes; no quedó nada a medias.",
      );
    }

    const blocks: Array<{
      item_id: string;
      title: string;
      start: string;
      end: string;
      minutes: number;
      commitment: string;
    }> = [];
    try {
      for (const block of plan.blocks) {
        const owner = checked[block.commitment];
        const item = await context.api.createItem({
          kind: "time_block",
          title: `Preparar: ${block.title}`,
          description: null,
          status: "todo",
          space_id: owner.spaceId,
          project_id: owner.projectId,
          assignee: null,
          starts_at: formatLocalTimestamp(block.start),
          ends_at: formatLocalTimestamp(block.end),
          due_date: null,
          calculation_id: null,
          estimated_minutes: block.minutes,
          priority: "high",
          tags: ["plan"],
          depends_on: [],
          recurrence: null,
          source: "assistant",
        });
        blocks.push({
          item_id: item.id,
          title: item.title,
          start: item.starts_at ?? formatLocalTimestamp(block.start),
          end: item.ends_at ?? formatLocalTimestamp(block.end),
          minutes: block.minutes,
          commitment: owner.input.title,
        });
      }
    } catch {
      const pending = createdDeadlines.length > 0 ? `los pendientes ${createdDeadlines.map((title) => `«${title}»`).join(", ")}` : "ningún pendiente";
      throw new Error(
        `Se crearon ${pending} y ${blocks.length} bloque(s); fallé al crear el bloque siguiente. Revisa el calendario.`,
      );
    }

    if (blocks.length > 0) {
      context.artifacts.blockId = blocks[0].item_id;
      context.artifacts.spaceId = checked[0].spaceId;
      requestNavigation("calendar", blocks[0].item_id);
    }

    const totalHours = Math.round((blocks.reduce((sum, block) => sum + block.minutes, 0) / 60) * 10) / 10;
    const spoken =
      blocks.length === 0
        ? "No encontré huecos antes de esas fechas"
        : `Armé ${blocks.length} bloque${blocks.length === 1 ? "" : "s"} de trabajo`;
    const message = [
      blocks.length > 0
        ? `Dejé ${blocks.length} bloque${blocks.length === 1 ? "" : "s"} (${totalHours} h) para ${[...new Set(blocks.map((block) => block.commitment))].join(" y ")}.`
        : "No pude apartar bloques.",
      ...blocks.map(
        (block) => `· ${block.title}: ${block.start.slice(0, 10)} de ${block.start.slice(11, 16)} a ${block.end.slice(11, 16)}`,
      ),
      ...plan.unscheduled.map((entry) => `No cupo «${entry.title}»: ${entry.reason}`),
      ...(createdDeadlines.length > 0 ? [`Pendientes creados: ${createdDeadlines.map((title) => `«${title}»`).join(", ")}.`] : []),
    ].join("\n");

    // `spoken` and `message` go first so a compact history keeps the human summary even if the
    // rest of the payload is trimmed for the next round-trip (T37).
    return {
      spoken,
      message,
      blocks: blocks.map((block) => ({
        item_id: block.item_id,
        title: block.title,
        start: block.start,
        end: block.end,
        minutes: block.minutes,
      })),
      commitments: checked.map((entry) => ({
        item_id: entry.itemId,
        title: entry.input.title,
        due_date: entry.input.due_date,
        created: createdDeadlines.includes(entry.input.title),
      })),
      unscheduled: plan.unscheduled,
      ignored_duplicates: args.commitments.length - inputs.length,
    };
  },
};

const listToday: AssistantTool = {
  name: "list_today",
  mutates: false,
  label: "Revisando lo de hoy",
  description: "Lista lo que vence o empieza hoy.",
  parameters: { type: "object", properties: {}, additionalProperties: false },
  schema: listTodayArgs,
  async run(rawArgs, context) {
    listTodayArgs.parse(rawArgs);
    const today = formatLocalDate(context.now());
    const items = await context.api.listItems({ due_before: today });
    const todayItems = items.filter(
      (item) => item.due_date === today || (item.starts_at?.startsWith(today) ?? false),
    );
    return { date: today, count: todayItems.length, items: todayItems };
  },
};

/** The tools the model can call, in a stable order (also the timeline order in tests). */
export const ASSISTANT_TOOLS: AssistantTool[] = [
  findProject,
  createItem,
  computeDeadline,
  scheduleBlock,
  scheduleReminder,
  listToday,
  listSpaces,
  navigate,
  planBlocks,
  runWorkflow,
];

/** Finds a tool by name, rejecting anything the model invented. */
export function findTool(name: string): AssistantTool | undefined {
  return ASSISTANT_TOOLS.find((tool) => tool.name === name);
}

/** Converts the registry into the provider's `tools` array. */
export function toolDefinitions(tools: AssistantTool[] = ASSISTANT_TOOLS): ToolDefinition[] {
  return tools.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));
}

/** What the app knows before a run, so the model only sees the tools the context needs (T37). */
export interface ToolSelectionOptions {
  /** `ProfileKind` of the active profile (lawyer, student, accountant…). */
  profileKind?: string | null;
  /** Rules of the profile; a lawyer has them, so the deadline tools always make sense. */
  ruleIds?: string[] | null;
  /** Whether the profile already has saved workflows (`run_workflow`). */
  hasWorkflows?: boolean;
  /** Whether the spaces are already listed in the system prompt (`list_spaces` then adds nothing). */
  hasSpaces?: boolean;
  /** What the person asked, to notice "planea", "vence", "hoy"… */
  prompt?: string;
}

/** Words that call for the deadline/block tools even outside a profile with rules. */
const DEADLINE_INTENT =
  /(venc|plazo|t[eé]rmino|reposici|recurso|auto|notific|audiencia|demanda|contestaci|traslado|d[ií]as?)/i;
/** Words that call for the multi-date planner. */
const PLAN_INTENT = /(plan|prepar|parcial|examen|entrega|estudi|repas|proyecto|dos fechas|varias fechas)/i;
/** Words that make `list_today` useful. */
const TODAY_INTENT = /\bhoy\b|\bmañana\b/i;
/** Words that still justify a single working block. */
const BLOCK_INTENT = /(bloque|calendario|agenda|reserva)/i;

/**
 * The subset of tools the model sees, by active profile and prompt (T37).
 *
 * Sending all ten verbose schemas on every round-trip pushed the demo over Groq's tokens per
 * minute. A lawyer's chain needs the deadline tools; a student's needs the planner; the generic
 * tools travel always. A tool that is not offered can never be called, so the selection is
 * conservative: it only drops a tool when neither the profile nor the words point at it.
 *
 * HUECO: the "which tools does this prompt need" step is keyword based, not a model decision. An
 * unusual phrasing outside the vocabulary of `DEADLINE_INTENT` / `PLAN_INTENT` could leave the
 * model without a tool it wanted. Falling back to `ASSISTANT_TOOLS` the first time a run cannot
 * finish is the way to close it; not needed for the demo's two chains (covered by tests).
 */
export function selectTools(options: ToolSelectionOptions = {}): AssistantTool[] {
  const prompt = options.prompt ?? "";
  const rules = options.ruleIds ?? [];
  const kind = options.profileKind ?? "";
  const deadlineDomain = rules.length > 0 || kind === "lawyer";
  const wantsDeadline = deadlineDomain || DEADLINE_INTENT.test(prompt);
  const wantsPlan = kind === "student" || PLAN_INTENT.test(prompt);
  const wantsToday = TODAY_INTENT.test(prompt);
  const wantsBlock = wantsDeadline || BLOCK_INTENT.test(prompt);

  const selected = ASSISTANT_TOOLS.filter((tool) => {
    switch (tool.name) {
      case "find_project":
      case "compute_deadline":
        return wantsDeadline;
      case "schedule_block":
        return wantsBlock;
      case "plan_blocks":
        return wantsPlan;
      case "list_today":
        return wantsToday;
      case "list_spaces":
        // With the spaces already in the system prompt, asking for them is a wasted round-trip.
        return !options.hasSpaces;
      case "run_workflow":
        return Boolean(options.hasWorkflows);
      default:
        return true;
    }
  });

  // The model must use the id the calendar knows (`reposicion`), not a guess: an unknown id
  // answers 422 and a real model then retries it until the step cap (T47). The ids travel in the
  // tool the model reads, so they only cost tokens when the lawyer chain is offered.
  return selected.map((tool) =>
    tool.name === "compute_deadline" && rules.length > 0 ? withRuleIds(tool, rules) : tool,
  );
}

/** A copy of `compute_deadline` whose description names the rules the profile actually has. */
function withRuleIds(tool: AssistantTool, rules: string[]): AssistantTool {
  const list = rules.join(", ");
  const parameters = tool.parameters as {
    properties?: Record<string, { description?: string }>;
  };
  return {
    ...tool,
    description: `${tool.description} Reglas del perfil: ${list}.`,
    parameters: {
      ...parameters,
      properties: {
        ...parameters.properties,
        rule_id: {
          ...parameters.properties?.rule_id,
          description: `Id de una de estas reglas: ${list}.`,
        },
      },
    },
  };
}

