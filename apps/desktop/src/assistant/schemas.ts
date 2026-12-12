/**
 * Runtime schemas for everything the assistant sees from outside (L4.2).
 *
 * The model proposes tool arguments; none of them is trusted. Each argument set has a strict
 * zod schema here, and tool results / API responses are validated with the small schemas at the
 * bottom before they reach the loop. Domain *types* still come from `@orbit/shared` (generated
 * from Rust, L2.3); these schemas validate the wire, they do not redefine the model.
 */

import { z } from "zod";

/** `YYYY-MM-DD`, the `due_date` shape of the contract (§1). */
export const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida: usa AAAA-MM-DD.");

/** `YYYY-MM-DD` that exists in the calendar (rejects 2026-02-31). */
export const calendarDate = dateOnly.refine((value) => {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}, "Esa fecha no existe en el calendario.");

/** RFC 3339 timestamp with offset, e.g. `2026-12-10T09:00:00-05:00`. */
export const timestamp = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/,
    "Fecha y hora inválidas: usa formato ISO 8601 con zona.",
  );

export const itemKind = z.enum([
  "task",
  "event",
  "deadline",
  "note",
  "milestone",
  "reminder",
  "time_block",
]);

export const itemPriority = z.enum(["low", "medium", "high", "urgent"]);

export const deadlineUnit = z.enum(["business_days", "calendar_days", "months"]);

/** `find_project` arguments: find a project (the lawyer's "proceso") by name. */
export const findProjectArgs = z.strictObject({
  query: z.string().min(1, "Dime qué proceso o proyecto busco.").max(200),
});

/** `create_item` arguments. `space_id` is required by the domain (§1). */
export const createItemArgs = z.strictObject({
  title: z.string().min(1, "El título no puede estar vacío.").max(300),
  space_id: z.string().min(1),
  kind: itemKind.optional(),
  project_id: z.string().min(1).nullable().optional(),
  due_date: dateOnly.nullable().optional(),
  description: z.string().max(2_000).nullable().optional(),
  estimated_minutes: z.number().int().positive().max(6_000).nullable().optional(),
  priority: itemPriority.optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
});

/** `compute_deadline` arguments. `rule_id` selects the calendar rule (§7). */
export const computeDeadlineArgs = z.strictObject({
  start_date: dateOnly,
  rule_id: z.string().min(1).max(120).optional(),
  amount: z.number().int().positive().max(400).optional(),
  unit: deadlineUnit.optional(),
  calendar: z.string().min(1).max(40).optional(),
});

/** `schedule_block` arguments: a working block before a deadline (demo step 4). */
export const scheduleBlockArgs = z
  .strictObject({
    starts_at: timestamp,
    ends_at: timestamp,
    title: z.string().min(1).max(300).optional(),
    space_id: z.string().min(1).optional(),
    project_id: z.string().min(1).nullable().optional(),
    source_item_id: z.string().min(1).nullable().optional(),
  })
  .refine(
    (block) => Date.parse(block.ends_at) > Date.parse(block.starts_at),
    "El bloque debe terminar después de empezar.",
  );

/** `schedule_reminder` arguments: a reminder at a concrete time or within N minutes. */
export const scheduleReminderArgs = z
  .strictObject({
    title: z.string().min(1, "Dime de qué te aviso.").max(200),
    at: timestamp.optional(),
    in_minutes: z.number().int().min(1).max(24 * 60).optional(),
  })
  .refine(
    (args) => (args.at === undefined) !== (args.in_minutes === undefined),
    "Indica la hora del recordatorio o dentro de cuántos minutos.",
  );

/** `navigate` arguments (T34): move to a view and, optionally, highlight an item. */
export const navigateArgs = z
  .strictObject({
    view: z.enum([
      "inicio",
      "calendario",
      "bandeja",
      "agentes",
      "espacio",
      "proyecto",
      "configuracion",
    ]),
    space_id: z.string().min(1).optional(),
    project_id: z.string().min(1).optional(),
    item_id: z.string().min(1).optional(),
    spoken: z.string().min(1).max(120).optional(),
  })
  .refine((args) => args.view !== "espacio" || Boolean(args.space_id), {
    message: "Para abrir un espacio, dime cuál.",
    path: ["space_id"],
  })
  .refine((args) => args.view !== "proyecto" || Boolean(args.project_id), {
    message: "Para abrir un proyecto, dime cuál.",
    path: ["project_id"],
  });

/** `plan_blocks` arguments (T36): commitments with a date and a number of hours. */
export const planBlocksArgs = z
  .strictObject({
    commitments: z
      .array(
        z.strictObject({
          title: z.string().min(1, "Dime qué hay que preparar.").max(200),
          due_date: calendarDate,
          hours: z.number().min(1, "Al menos una hora.").max(24),
          space_id: z.string().min(1).optional(),
          project_id: z.string().min(1).nullable().optional(),
          item_id: z.string().min(1).nullable().optional(),
        }),
      )
      .min(1)
      .max(6),
    daily_max_hours: z.number().min(1).max(4).optional(),
    start_hour: z.number().int().min(5).max(12).optional(),
    end_hour: z.number().int().min(14).max(23).optional(),
  })
  .refine(
    (args) => args.start_hour === undefined || args.end_hour === undefined || args.start_hour < args.end_hour,
    "La jornada debe terminar después de empezar.",
  );

/** `run_workflow` arguments (T24): a saved workflow plus the values its variables need. */
export const runWorkflowArgs = z.strictObject({
  workflow_id: z.string().min(1),
  variables: z.record(z.string(), z.string()).optional(),
});

/** `list_today` arguments: nothing to ask, the server decides what "today" means. */
export const listTodayArgs = z.strictObject({});

/** A chat message as sent back by the provider (OpenAI-compatible). */
export const toolCallSchema = z.object({
  id: z.string().min(1),
  type: z.literal("function").optional(),
  function: z.object({
    name: z.string().min(1),
    arguments: z.string(),
  }),
});

export const assistantMessageSchema = z.object({
  role: z.string().optional(),
  content: z.string().nullable().optional(),
  tool_calls: z.array(toolCallSchema).optional(),
  /** Set by the local bridge when a second model answered after the primary was limited (T41). */
  orbit_fallback: z.string().min(1).optional(),
  /** Provider rate-limit headers, forwarded by the bridge (`x-ratelimit-*`, T47). */
  orbit_rate_limit: z.record(z.string(), z.string()).optional(),
});

/** The chat-completions envelope the backend proxies unchanged. */
export const chatCompletionSchema = z.object({
  choices: z
    .array(z.object({ message: assistantMessageSchema }))
    .min(1, "El modelo no devolvió ninguna respuesta."),
  /** Model that answered when the primary was rate limited (added by `crates/llm`). */
  orbit_fallback: z.string().min(1).optional(),
  /** Rate-limit headers sent by the provider (added by `crates/llm`, T47). */
  orbit_rate_limit: z.record(z.string(), z.string()).optional(),
});

/** Minimal shape of a project we trust from `GET /api/projects`. */
export const projectsResponseSchema = z.object({
  projects: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string(),
      space_id: z.string().min(1),
    }),
  ),
});

/** Minimal shape of a space we trust from `GET /api/spaces`. */
export const spacesResponseSchema = z.object({
  spaces: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
      }),
    )
    .min(1, "No hay espacios donde guardar el recordatorio."),
});

/** Minimal shape of an item we trust from `POST /api/items`. */
export const itemEnvelopeSchema = z.object({
  item: z.object({
    id: z.string().min(1),
    title: z.string(),
    space_id: z.string().min(1).optional(),
    due_date: z.string().nullable().optional(),
    project_id: z.string().nullable().optional(),
  }),
});

/** Minimal shape of an item list from `GET /api/items`. */
export const itemsResponseSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string(),
      kind: z.string(),
      status: z.string(),
      space_id: z.string().min(1).optional(),
      due_date: z.string().nullable().optional(),
      starts_at: z.string().nullable().optional(),
      ends_at: z.string().nullable().optional(),
      project_id: z.string().nullable().optional(),
    }),
  ),
});

/** `POST /api/deadlines/calculate` returns `{ result }` (§3, §7). */
export const deadlineResponseSchema = z.object({
  result: z.object({
    due_date: z.string(),
    explanation_es: z.string(),
    rule: z.object({ id: z.string(), name: z.string(), norm: z.string() }),
    counted_days: z.array(z.string()),
    excluded_days: z.array(
      z.object({
        date: z.string(),
        reason: z.enum(["weekend", "holiday", "judicial_recess"]),
        label: z.string(),
      }),
    ),
  }),
});

/** `POST /api/items/:id/deadlines/calculate` persists the calculation and links it (§3). */
export const itemDeadlineResponseSchema = z.object({
  result: deadlineResponseSchema.shape.result,
  calculation: z.object({ id: z.string().min(1), item_id: z.string().min(1) }),
});

export type FindProjectArgs = z.infer<typeof findProjectArgs>;
export type CreateItemArgs = z.infer<typeof createItemArgs>;
export type ComputeDeadlineArgs = z.infer<typeof computeDeadlineArgs>;
export type ScheduleBlockArgs = z.infer<typeof scheduleBlockArgs>;
export type ScheduleReminderArgs = z.infer<typeof scheduleReminderArgs>;
export type ToolCall = z.infer<typeof toolCallSchema>;
export type AssistantMessage = z.infer<typeof assistantMessageSchema>;
