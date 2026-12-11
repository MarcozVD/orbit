const dayMs = 86_400_000;

export function isoDate(date: Date): string {
  const value = date.toISOString();
  if (value[0] === "+" || value[0] === "-") {
    throw new Error("La fecha calculada está fuera del intervalo admitido");
  }
  return value.slice(0, 10);
}

export function parseDate(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || isoDate(date) !== value) {
    throw new Error("Indica una fecha válida en formato AAAA-MM-DD");
  }
  return date;
}

export function addDays(date: Date, amount: number): Date {
  return new Date(date.getTime() + amount * dayMs);
}

export function addMonths(date: Date, amount: number): Date {
  const target = new Date(date);
  target.setUTCMonth(date.getUTCMonth() + amount + 1, 0);
  target.setUTCDate(Math.min(date.getUTCDate(), target.getUTCDate()));
  return target;
}

export function dayLabel(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

const bogotaDate = new Intl.DateTimeFormat("es-CO", {
  timeZone: "America/Bogota",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function today(now = new Date()): string {
  const { year, month, day } = Object.fromEntries(bogotaDate.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${year}-${month}-${day}`;
}
