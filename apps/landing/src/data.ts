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

export const trades = [
  {
    name: "Abogado",
    line: "Procesos, poderdantes y audiencias. Términos en días hábiles con la norma y el cálculo visibles.",
  },
  {
    name: "Estudiante",
    line: "Materias, entregas y parciales. Bloques de estudio antes de cada fecha, sin choques.",
  },
  {
    name: "Contador",
    line: "Clientes y obligaciones. Vencimientos tributarios que no se pasan por alto.",
  },
  {
    name: "Médica",
    line: "Pacientes y controles. Agenda y seguimientos con recordatorios.",
  },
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

