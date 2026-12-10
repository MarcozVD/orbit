/**
 * UI text, in Spanish, kept out of the components (L3.1).
 * Words that belong to the profession (proceso, audiencia…) never live here: they come from the
 * active profile's vocabulary.
 */
export const es = {
  "app.name": "Orbit",
  "nav.today": "Hoy",
  "nav.inbox": "Bandeja",
  "view.kanban": "Kanban",
  "view.list": "Lista",
  "view.calendar": "Calendario",
  "view.projects": "Proyectos",
  "state.loading": "Cargando…",
  "state.retry": "Reintentar",
  "state.offline.title": "Orbit no está conectado",
  "state.offline.body": "No pudimos hablar con el núcleo de Orbit en este equipo. Tus datos están a salvo; revisa que Orbit esté en marcha e inténtalo de nuevo.",
  "state.error.title": "No pudimos cargar esta vista",
  "state.empty.items.title": "Aún no hay nada aquí",
  "state.empty.items.body": "Crea el primer elemento y aparecerá en todas las vistas.",
  "action.create": "Nuevo",
  "action.save": "Guardar",
  "action.cancel": "Cancelar",
  "action.calc": "Ver cálculo",
  "action.plan": "Planear",
  "toast.created": "Creado",
  "toast.saved": "Cambios guardados",
  "toast.moved": "Movido",
  "toast.failed": "No se pudo completar la acción",
  "toast.profile": "Perfil cambiado",
  "item.new": "Nuevo elemento",
  "item.edit": "Editar elemento",
  "item.title": "Título",
  "item.description": "Descripción",
  "item.kind": "Tipo",
  "item.status": "Estado",
  "item.priority": "Prioridad",
  "item.space": "Espacio",
  "item.project": "Proyecto",
  "item.none": "Ninguno",
  "item.due": "Fecha límite",
  "item.starts": "Empieza",
  "item.ends": "Termina",
  "item.titleRequired": "Escribe un título",
  "item.calc.none": "Esta fecha no tiene un cálculo guardado.",
  "kind.task": "Tarea",
  "kind.event": "Evento",
  "kind.deadline": "Vencimiento",
  "kind.note": "Nota",
  "kind.milestone": "Hito",
  "kind.reminder": "Recordatorio",
  "kind.time_block": "Bloque de tiempo",
  "status.backlog": "Pendiente",
  "status.todo": "Por hacer",
  "status.in_progress": "En curso",
  "status.blocked": "Bloqueado",
  "status.done": "Hecho",
  "status.cancelled": "Cancelado",
  "priority.low": "Baja",
  "priority.medium": "Media",
  "priority.high": "Alta",
  "priority.urgent": "Urgente",
  "inbox.title": "Bandeja",
  "inbox.subtitle": "Lo que llegó y aún no tiene plan.",
  "inbox.empty.title": "Bandeja vacía",
  "inbox.empty.body": "Todo lo que llega queda aquí hasta que lo planees.",
  "list.title": "Lista",
  "list.filter.all": "Todos",
  "list.col.title": "Título",
  "list.col.status": "Estado",
  "list.col.due": "Fecha límite",
  "list.col.priority": "Prioridad",
  "calendar.title": "Calendario",
  "calendar.empty": "No hay fechas ni eventos para mostrar.",
  "projects.new": "Nuevo",
  "projects.progressOf": "Avance de",
  "projects.name": "Nombre",
  "projects.progress": "Avance",
  "projects.next": "Próxima fecha",
  "projects.none": "Sin fecha próxima",
  "projects.open": "Ver elementos",
  "projects.status.active": "Activo",
  "projects.status.paused": "En pausa",
  "projects.status.done": "Terminado",
  "projects.status.archived": "Archivado",
  "board.empty": "Suelta aquí",
  "board.nospace": "Este perfil aún no tiene espacios.",
  "soon.title": "Próximamente",
  "soon.body": "Esta parte de Orbit llega en otra etapa. Por ahora no hay nada que configurar aquí.",
  "assistant.none": "Asistente sin conectar: modelo no configurado",
  "window.minimize": "Minimizar",
  "window.maximize": "Maximizar",
  "window.close": "Cerrar",
} as const;

export type MessageKey = keyof typeof es;

/** The only locale for now; the app ships in Spanish. */
export const locale = "es" as const;

/** Looks up a UI string. Unknown keys fall back to the key itself so nothing ever crashes. */
export function t(key: MessageKey): string {
  return es[key] ?? key;
}

/** Looks up a key built at runtime (e.g. `status.${item.status}`), falling back to the raw value. */
export function tDynamic(prefix: string, value: string): string {
  const key = `${prefix}.${value}`;
  return key in es ? es[key as MessageKey] : value;
}
