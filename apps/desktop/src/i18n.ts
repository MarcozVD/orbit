/**
 * UI text, in Spanish, kept out of the components (L3.1).
 *
 * Only the base shell lives here for now; each view brings its own section as it lands.
 */
export const es = {
  "app.name": "Orbit",
  "app.tagline": "Tu trabajo, organizado como lo organiza tu oficio.",
  "shell.title": "Esqueleto listo",
  "shell.body":
    "El núcleo Rust, los tipos compartidos y la interfaz están conectados. Las vistas llegan en sus propias tareas.",
  "shell.types": "Tipos de dominio generados desde Rust",
  "shell.run.ui": "Interfaz en el navegador",
  "shell.run.app": "Ventana de escritorio",
  "shell.run.ui.cmd": "pnpm --filter desktop dev",
  "shell.run.app.cmd": "pnpm --filter desktop tauri dev",
  "shell.sample": "Datos de ejemplo",
  "shell.sample.cmd": "pnpm seed",
} as const;

export type MessageKey = keyof typeof es;

/** The only locale for now; the app ships in Spanish. */
export const locale = "es" as const;

/** Looks up a UI string. Unknown keys fall back to the key itself so nothing ever crashes. */
export function t(key: MessageKey): string {
  return es[key];
}
