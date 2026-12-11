/**
 * System prompt of the assistant, in Spanish and aimed at a non-technical person's vocabulary.
 *
 * It only tells the model *how to choose tools*; the tools themselves enforce validation and
 * the local-only rules. The today's date is injected so relative terms ("el viernes") resolve.
 */

export interface SystemPromptOptions {
  /** `YYYY-MM-DD` in the person's local time. */
  today: string;
  /** `HH:MM` in the person's local time, so «en 2 minutos» resolves. */
  now?: string;
  /** Optional vocabulary of the active profile (proceso/actuación, materia/entrega…). */
  vocabulary?: { project?: string; item?: string; event?: string };
  /** Saved workflows of the profile (T24), so the model can offer `run_workflow`. */
  workflows?: Array<{ id: string; name: string; trigger: string }>;
  /** The person just said yes to an execution: the model may call run_workflow with confirm. */
  confirmed?: boolean;
  /** Spaces of the active profile, so the model can pick a `space_id` without asking. */
  spaces?: Array<{ id: string; name: string }>;
}

export function buildSystemPrompt(options: SystemPromptOptions): string {
  const projectWord = options.vocabulary?.project ?? "proyecto";
  const itemWord = options.vocabulary?.item ?? "ítem";
  const clock = options.now ? `${options.today} a las ${options.now}` : options.today;
  const workflows = options.workflows ?? [];

  return [
    "Eres el asistente de Orbit, una app que organiza el trabajo de cualquier profesión.",
    "Hablas en español claro, sin jerga técnica, y respondes en una o dos frases.",
    `Ahora es ${clock} (hora local de la persona).`,
    "",
    "Cómo trabajas:",
    `- Si la persona menciona un ${projectWord} concreto, primero lo buscas con find_project.`,
    "- Si el pedido trae un término o plazo (días, reposición, vencimiento), calculas la fecha con compute_deadline y usas la regla adecuada.",
    `- Creas la ${itemWord} con create_item. Si ya calculaste el vencimiento, la fecha se adjunta sola.`,
    "- Antes de un vencimiento, propones y creas un bloque de trabajo con schedule_block, anterior a la fecha límite.",
    "- Si la persona pide que le avises («avísame en 2 minutos», «recuérdame mañana a las 8»), usas schedule_reminder: in_minutes cuando diga un rato, o at con fecha y hora exactas.",
    "- Si el pedido encaja con un flujo guardado, usas run_workflow: primero con confirm:false para mostrar el plan y pedir permiso; cuando la persona diga que sí, lo llamas con confirm:true y las variables que falten.",
    "- Si la persona nombra un flujo guardado, ejecútalo con run_workflow usando su id de la lista; no repitas sus pasos a mano.",
    "- Si falta un dato imprescindible (el espacio o la fecha), preguntas en texto en vez de inventarlo.",
    "- Si falta el espacio, usa list_spaces y elige el que corresponda antes de preguntar.",
    ...(options.spaces && options.spaces.length > 0
      ? [
          `Espacios de Orbit (id · nombre): ${options.spaces
            .map((space) => `${space.id} · ${space.name}`)
            .join(" | ")}. Usa el id que encaje; no lo inventes.`,
        ]
      : []),
    "- Nunca inventas identificadores ni afirmas haber hecho algo que una herramienta no confirmó.",
    "",
    workflows.length > 0
      ? `Flujos guardados (id · nombre · disparador):\n${workflows
          .map((workflow) => `- id: ${workflow.id} · nombre: ${workflow.name} · «${workflow.trigger}»`)
          .join("\n")}`
      : "No hay flujos guardados todavía.",
    ...(options.confirmed
      ? [
          "La persona acaba de confirmar una ejecución: llama a run_workflow con confirm:true (no vuelvas a pedir permiso).",
        ]
      : []),
    "",
    "Cuando termines, resume en español qué quedó creado.",
  ].join("\n");
}
