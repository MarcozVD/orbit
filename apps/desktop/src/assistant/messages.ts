/**
 * Spanish strings of the assistant (L3.1). The app renders these; the model never sees them.
 */

export const assistantText = {
  /** Shown in the bar while the assistant sends anything to the cloud model (L4.7). */
  privacyNotice:
    "Se envían a Groq tu pedido y los datos de los procesos e ítems que el asistente consulte; si usas el micrófono, también el audio de tu voz para transcribirlo. El audio no se guarda en disco ni en registros.",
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
  micMissing: "No encontramos un micrófono en este equipo.",
  micBusy: "El micrófono está en uso por otra aplicación.",
  micStartFailed: "No se pudo iniciar el micrófono. Comprueba el dispositivo e inténtalo de nuevo.",
  transcribeFailed: "No se pudo transcribir el audio. Inténtalo de nuevo.",
  chunkFailed: "Se perdió un trozo de lo que dictabas. Si falta algo, repite esa parte.",
  /** Shown while the provider rate limits the assistant (T41). */
  waitingRate: "El servicio va lento; espero un momento y sigo…",
  /** Shown while the queue spaces two calls or a temporary failure is retried. */
  waitingPace: "Un momento; organizo las llamadas para no pasarme del límite…",
  /** The daily allowance is gone: retrying today never helps (T47). */
  dailyLimit:
    "Se acabó el cupo de hoy del modelo. Cambia de modelo en Configuración o vuelve mañana: lo que ya hice quedó guardado.",
} as const;

export type AssistantTextKey = keyof typeof assistantText;
