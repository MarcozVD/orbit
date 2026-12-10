const dateFmt = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** "2026-12-08" → "martes 8 de diciembre" (sin desfase de zona horaria). */
export function longDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return dateFmt.format(d);
}
