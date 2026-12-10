import type { Space } from "@orbit/shared";
import { cn } from "@orbit/ui";

export function SpaceChips({
  spaces,
  value,
  onChange,
  allLabel,
}: {
  spaces: Space[];
  value: string | null;
  onChange: (id: string | null) => void;
  allLabel?: string;
}) {
  const chip = (id: string | null, label: string) => (
    <button
      key={id ?? "all"}
      type="button"
      onClick={() => onChange(id)}
      aria-pressed={value === id}
      className={cn(
        "cursor-pointer rounded-control px-2.5 py-1 text-[13px] transition-colors",
        value === id ? "bg-accent text-accent-foreground" : "bg-surface hover:bg-muted",
      )}
    >
      {label}
    </button>
  );
  return (
    <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Espacios">
      {allLabel ? chip(null, allLabel) : null}
      {[...spaces].sort((a, b) => a.order - b.order).map((s) => chip(s.id, s.name))}
    </div>
  );
}
