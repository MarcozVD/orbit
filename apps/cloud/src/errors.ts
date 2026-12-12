const messages = {
  invalid_input: 'Revisa los datos de la solicitud.',
  invalid_credentials: 'Identificador o credencial incorrectos.',
  unauthorized: 'Inicia sesión para continuar.',
  forbidden: 'Tu cuenta no tiene permiso para esta acción.',
  origin_forbidden: 'Este origen no está autorizado.',
  not_found: 'Recurso no disponible.',
  method_not_allowed: 'Método no permitido.',
  payload_too_large: 'La solicitud supera el tamaño permitido.',
  rate_limited: 'Demasiadas solicitudes. Espera antes de volver a intentarlo.',
  service_busy: 'El servicio está ocupado. Espera un momento y vuelve a intentarlo.',
  team_required: 'El espacio necesita un plan Equipos activo.',
  team_exists: 'Esta cuenta ya tiene un equipo.',
  seats_full: 'El equipo no tiene asientos disponibles.',
  already_member: 'La cuenta ya pertenece al equipo.',
  model_unavailable: 'El modelo de Orbit requiere un plan que lo incluya.',
  quota_exhausted: 'Se agotó el cupo diario del modelo de Orbit. Intenta mañana o usa tu propio modelo.',
  usage_conflict: 'Este identificador de uso ya se registró con otros datos.',
  billing_manual: 'La facturación está en modo manual. Contacta al administrador para cambiar de plan.',
  billing_disabled: 'Esta cuenta usa facturación de prueba en Stripe.',
  checkout_pending: 'Ya hay una sesión de prueba pendiente para otro plan.',
  subscription_exists: 'Gestiona tu suscripción de prueba desde el portal.',
  subscription_missing: 'Esta cuenta aún no tiene suscripción de prueba.',
  stripe_unavailable: 'La facturación de prueba no está disponible en este momento.',
  invalid_signature: 'Firma del webhook inválida.',
  internal_error: 'El servicio no pudo procesar tu solicitud.',
} as const;

export type ErrorCode = keyof typeof messages;

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: Record<string, unknown>;
  readonly headers?: Record<string, string>;

  constructor(
    status: number,
    code: ErrorCode,
    details?: Record<string, unknown>,
    headers?: Record<string, string>,
  ) {
    super(messages[code]);
    this.status = status;
    this.code = code;
    this.details = details;
    this.headers = headers;
  }
}
