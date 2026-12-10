/**
 * Spanish strings of the assistant (L3.1). The app renders these; the model never sees them.
 */

export const assistantText = {
  /** Shown in the bar while the assistant sends anything to the cloud model (L4.7). */
  privacyNotice:
    "Para entender tu pedido, se envía al proveedor del modelo (Groq). No se comparte nada más de tus datos.",
  noModel: "Sin modelo conectado. Conecta tu clave en Ajustes para usar el asistente.",
  placeholder: "Escríbele o dicta lo que necesitas…",
  send: "Enviar",
  recording: "Escuchando…",
  transcribing: "Transcribiendo…",
  stop: "Detener",
  retry: "Reintentar",
  empty: "Aún no hay nada. Pídele algo al asistente, por ejemplo: «me notificaron un auto en el proceso Pérez, tengo tres días».",
  thinking: "Pensando…",
  voiceUnsupported: "Este entorno no permite grabar audio. Escribe tu pedido.",
  micDenied: "No se pudo usar el micrófono. Revisa los permisos.",
  transcribeFailed: "No se pudo transcribir el audio. Inténtalo de nuevo.",
} as const;

export type AssistantTextKey = keyof typeof assistantText;
