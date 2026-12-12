/** Landing copy and data. Prices follow D49 (cumulative plans, IDEA §23). */

export const steps = [
  {
    title: "Dices a qué te dedicas",
    body: "Por voz o por texto. “Soy abogada, llevo procesos civiles y tengo audiencias casi todas las semanas.”",
  },
  {
    title: "Orbit arma tu tablero",
    body: "Espacios, columnas, vocabulario y reglas de tu oficio: términos en días hábiles, entregas, vencimientos tributarios.",
  },
  {
    title: "Hablas y el agente hace el trabajo",
    body: "Crea la actuación, calcula el plazo y te muestra el cálculo, reserva un bloque y programa el aviso. Tú decides.",
  },
] as const;

export const values = [
  { title: "Local-first", body: "Tus datos viven en tu equipo. La nube es opcional." },
  { title: "Voz y texto", body: "Habla y el asistente actúa; o escribe, si prefieres." },
  { title: "Con reglas del oficio", body: "Festivos, vacancia, términos y su cálculo a la vista." },
  { title: "Con agentes, si los usas", body: "Cualquier orquestador reporta avance en su apartado." },
] as const;

export const differentials = [
  {
    title: "Habla y se hace",
    body: "Dictas “entrega de Cálculo para el viernes” y aparece el ítem, con su bloque de estudio y su recordatorio.",
    icon: "mic" as const,
  },
  {
    title: "Flujos que aprende",
    body: "Le enseñas una vez la cadena que repites —buscar el proceso, crear la actuación, calcular el plazo— y la guarda como flujo.",
    icon: "flow" as const,
  },
  {
    title: "Módulos por oficio",
    body: "Cada sección es un tablero: pones el calendario junto al kanban, el chat junto a los vencimientos.",
    icon: "layout" as const,
  },
  {
    title: "Tus agentes, a la vista",
    body: "Si trabajas con agentes de IA, ves su avance, sus preguntas y sus aprobaciones sin abrir una terminal.",
    icon: "plug" as const,
  },
  {
    title: "Todo local",
    body: "Sin cuenta obligatoria y sin depender de la nube. Si conectas un modelo, la app te avisa cuando lo usa.",
    icon: "lock" as const,
  },
] as const;

/** The trades that exist today (crates/store/data/profiles.json). Persona: "por ahora 4, para más profesiones". */
export const trades = [
  {
    name: "Abogado",
    spaces: ["Procesos", "Poderdantes", "Audiencias"],
    line: "Términos en días hábiles con festivos y vacancia judicial, y el cálculo a la vista.",
    example: "«Me notificaron un auto en el proceso López, tengo tres días.»",
  },
  {
    name: "Estudiante",
    spaces: ["Materias", "Entregas", "Personal"],
    line: "Entregas y parciales con bloques de estudio antes de cada fecha, sin choques.",
    example: "«Entrega de Cálculo para el viernes.»",
  },
  {
    name: "Contador",
    spaces: ["Clientes", "Obligaciones", "Documentos"],
    line: "Obligaciones de cada cliente con su vencimiento, para que ninguna se pase.",
    example: "«¿Qué le vence a Ferretería Andina este mes?»",
  },
  {
    name: "Médica",
    spaces: ["Pacientes", "Agenda", "Controles"],
    line: "Citas y controles con recordatorios, y los pacientes por iniciales hasta que tú decidas.",
    example: "«Control de M. P. G. en dos semanas.»",
  },
] as const;

/** Where deadlines live before Orbit (the problem section). */
export const scattered = [
  "El chat con el cliente",
  "Una hoja de cálculo",
  "La agenda de papel",
  "Un correo sin leer",
  "Tu memoria a las 11 p. m.",
] as const;

/** The assistant's five internal agents (T55/T56), in plain words. */
export const agents = [
  { name: "Conversador", role: "Te escucha y entiende lo que pides." },
  { name: "Lector", role: "Lee lo que pegas: un auto, un correo, un programa." },
  { name: "Sintetizador", role: "Lo resume en fechas, partes y obligaciones." },
  { name: "Clasificador", role: "Decide en qué espacio va cada cosa." },
  { name: "Planificador", role: "Te propone qué crear. Tú confirmas." },
] as const;

/** Orbit next to Notion, the closest tool people know. Fair to Notion on purpose. */
export const versusNotion = [
  { topic: "Para empezar", notion: "Una página en blanco: armas tú cada base de datos.", orbit: "Dices a qué te dedicas y se arma con tus espacios, tu vocabulario y tus reglas." },
  { topic: "Las fechas", notion: "Una fecha que escribes a mano.", orbit: "Calcula el plazo en días hábiles, con festivos y vacancia, y te muestra el cálculo." },
  { topic: "El asistente", notion: "Escribe, resume y responde sobre tus páginas.", orbit: "Te escucha por voz, lee lo que pegas y propone qué crear; nada se guarda sin tu sí." },
  { topic: "Tus datos", notion: "En la nube de Notion.", orbit: "En tu equipo. La nube es opcional y la app avisa cuando algo sale." },
  { topic: "Los avisos", notion: "Recordatorios de fecha.", orbit: "Avisos de vencimiento con horas de silencio, sin leer datos sensibles en voz alta." },
] as const;

export const plans = [
  {
    name: "Gratis",
    price: "0 USD",
    cadence: "para siempre",
    pitch: "Para empezar con tu oficio en tu equipo.",
    features: [
      { text: "Todo local: tus datos en tu máquina" },
      { text: "2 perfiles de oficio" },
      { text: "Vistas, reglas y cálculo de vencimientos" },
      { text: "Trae tu propio modelo (Groq, Ollama…)" },
      { text: "Avisos básicos en el escritorio" },
    ],
    cta: "Empezar gratis",
    highlight: false,
  },
  {
    name: "Pro",
    price: "10 USD",
    cadence: "por mes",
    pitch: "Para una persona que vive de esto.",
    features: [
      { text: "Todo lo de Gratis" },
      { text: "Modelo de Orbit incluido, sin configurar nada", soon: true },
      { text: "Perfiles ilimitados" },
      { text: "Google Calendar y Outlook, con sincronización", soon: true },
      { text: "Avisos avanzados y flujos guardados" },
      { text: "Paquetes de oficio verificados", soon: true },
    ],
    cta: "Elegir Pro",
    highlight: true,
  },
  {
    name: "Equipos",
    price: "7 USD",
    cadence: "por persona / mes",
    pitch: "Pro con un 30 % menos, para trabajar juntos.",
    features: [
      { text: "Todo lo de Pro, por persona" },
      { text: "10 personas = 70 USD/mes" },
      { text: "Espacios compartidos", soon: true },
      { text: "Roles y permisos", soon: true },
      { text: "Auditoría de lo que cambió y quién", soon: true },
    ],
    cta: "Elegir Equipos",
    highlight: false,
  },
] as const;

export const faqs = [
  {
    q: "¿Mis datos salen de mi equipo?",
    a: "No, por defecto todo se guarda en tu máquina. Solo se envía lo que tú pidas al modelo que elijas —y la app te avisa— o el audio al transcribir tu voz. No hay cuenta obligatoria ni servidor propio.",
  },
  {
    q: "¿Necesito conectar un modelo de IA?",
    a: "Para escribirle o hablarle, sí: puedes traer una clave de Groq, OpenRouter o un modelo local. Sin modelo, la app sigue funcionando: onboarding, vistas, vencimientos y avisos.",
  },
  {
    q: "¿Qué son los flujos que aprende?",
    a: "Una cadena de pasos que repites. La escribes en lenguaje natural (“cuando me notifiquen un auto, crea la actuación, calcula el plazo y recuérdame el día antes”) o la guardas desde algo que el asistente acaba de hacer. Se ejecuta solo cuando tú pulsas Ejecutar.",
  },
  {
    q: "¿Funciona con mis agentes?",
    a: "Si trabajas con orquestadores de agentes (Hermes, herdrapp, Claude Code…), se conectan como una fuente más y ves su avance, sus preguntas y sus aprobaciones. Si no los usas, ese apartado ni aparece.",
  },
  {
    q: "¿En qué sistemas corre?",
    a: "Es una app de escritorio: Windows, macOS y Linux. La beta se abre al terminar la hackatón; esta página todavía no recoge datos ni cobra.",
  },
  {
    q: "¿Cómo se calculan los términos?",
    a: "Con las reglas del oficio: festivos, vacancia judicial y días hábiles según la norma. Cada vencimiento muestra qué días se contaron, cuáles se excluyeron y con qué artículo.",
  },
] as const;

