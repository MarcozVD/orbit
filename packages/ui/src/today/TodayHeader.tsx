export function TodayHeader({ greetingName, dateLabel, summary }: { greetingName: string; dateLabel: string; summary: string }) {
  return (
    <header
      data-today-header
      className="relative overflow-hidden rounded-frame px-8 py-7"
      style={{ background: "linear-gradient(135deg, var(--sky-from) 0%, var(--sky-via) 55%, var(--sky-to) 120%)" }}
    >
      <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-white/80">{dateLabel}</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">Buenos días, {greetingName}</h1>
      <p className="mt-1.5 text-[15px] text-white/90">{summary}</p>
    </header>
  );
}
