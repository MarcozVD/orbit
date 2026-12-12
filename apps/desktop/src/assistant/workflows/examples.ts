/**
 * Ready-made flows shown when creating one (T42 Q9): real drafts the editor opens filled in, so the
 * person starts from an example instead of an empty form. Words in `{{…}}` are asked on each run.
 */

import type { WorkflowDraft } from "./model.ts";

export interface WorkflowExample {
  id: string;
  /** What it does, in one line. */
  summary: string;
  draft: WorkflowDraft;
}

export const WORKFLOW_EXAMPLES: WorkflowExample[] = [
  {
    id: "deadline-with-reminder",
    summary: "Crea el vencimiento en su proyecto y te avisa para revisarlo.",
    draft: {
      name: "Nuevo vencimiento con aviso",
      trigger: "Cuando me llegue algo con plazo",
      steps: [
        { tool: "find_project", args: { query: "{{proceso}}" } },
        { tool: "create_item", args: { title: "{{asunto}}", space_id: "{{space_id}}", project_id: "{{project_id}}", kind: "deadline", due_date: "{{fecha}}" } },
        { tool: "schedule_reminder", args: { title: "Revisar: {{asunto}}", in_minutes: 60 } },
      ],
    },
  },
  {
    id: "focus-block",
    summary: "Reserva un bloque de trabajo y te recuerda empezar a tiempo.",
    draft: {
      name: "Bloque de concentración",
      trigger: "Cuando quiera reservar tiempo para algo",
      steps: [
        { tool: "schedule_block", args: { title: "{{tema}}", starts_at: "{{inicio}}", ends_at: "{{fin}}" } },
        { tool: "schedule_reminder", args: { title: "Empieza: {{tema}}", at: "{{inicio}}" } },
      ],
    },
  },
  {
    id: "morning-review",
    summary: "Revisa tu plan de hoy y te deja un aviso para mirarlo.",
    draft: {
      name: "Repaso de la mañana",
      trigger: "Cada mañana, al empezar el día",
      steps: [
        { tool: "list_today", args: {} },
        { tool: "schedule_reminder", args: { title: "Mira tu plan de hoy", in_minutes: 5 } },
      ],
    },
  },
];
