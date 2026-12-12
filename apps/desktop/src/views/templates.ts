/**
 * Ready-made requests for the assistant box on Inicio (T42 Q21), by trade. They fill the box; the
 * person edits and sends. Plain data, no model involved.
 */
export interface Template {
  label: string;
  prompt: string;
}

const BY_TRADE: Record<string, Template[]> = {
  "profile:lawyer": [
    { label: "Me notificaron un auto", prompt: "Me notificaron por estado un auto en el proceso " },
    { label: "Preparar una audiencia", prompt: "Prepárame la audiencia de " },
    { label: "¿Cuándo vence un recurso?", prompt: "¿Cuándo vence un recurso de reposición notificado hoy?" },
    { label: "Qué vence esta semana", prompt: "¿Qué términos me vencen esta semana?" },
  ],
  "profile:student": [
    { label: "Tengo un parcial", prompt: "Tengo parcial de " },
    { label: "Armar plan de estudio", prompt: "Ármame un plan de estudio para esta semana sin choques" },
    { label: "Nueva entrega", prompt: "Tengo una entrega de " },
    { label: "Qué tengo hoy", prompt: "¿Qué tengo para hoy?" },
  ],
  "profile:accountant": [
    { label: "Obligaciones del mes", prompt: "¿Qué obligaciones vencen este mes?" },
    { label: "Nuevo cliente", prompt: "Registra un cliente nuevo: " },
    { label: "Recordar una declaración", prompt: "Recuérdame la declaración de " },
  ],
  "profile:doctor": [
    { label: "Agendar control", prompt: "Agenda un control para " },
    { label: "Pendientes de hoy", prompt: "¿Qué pendientes clínicos tengo hoy?" },
    { label: "Seguimiento", prompt: "Programa un seguimiento a " },
  ],
};

const COMMON: Template[] = [
  { label: "Qué tengo hoy", prompt: "¿Qué tengo para hoy?" },
  { label: "Crear una tarea", prompt: "Crea una tarea: " },
  { label: "Bloquear tiempo", prompt: "Resérvame dos horas para " },
];

export function templatesFor(profileId: string | null | undefined): Template[] {
  return (profileId && BY_TRADE[profileId]) || COMMON;
}
