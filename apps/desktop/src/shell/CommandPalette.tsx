import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { t } from "../i18n.ts";
import { filterCommands, type Command } from "../lib/palette.ts";
import { popIn } from "./motion.ts";

/** Ctrl+K: type to go to a view or do something, with the keyboard only if the person wants. */
export function CommandPalette({ open, onClose, commands, onRun }: { open: boolean; onClose: () => void; commands: Command[]; onRun: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const shown = useMemo(() => filterCommands(commands, query), [commands, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    input.current?.focus();
    return popIn(panel.current, -10);
  }, [open]);

  if (!open) return null;
  const run = (c: Command | undefined) => {
    if (!c) return;
    onClose();
    onRun(c.id);
  };
  const groups = [...new Set(shown.map((c) => c.group))];
  return (
    <div className="fixed inset-0 z-[2100] flex items-start justify-center bg-background/70 pt-[14vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label={t("palette.title")} className="w-full max-w-xl overflow-hidden rounded-card border border-border bg-surface">
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="size-4 text-muted-foreground" />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, shown.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(shown[active]);
              } else if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder={t("top.search")}
            aria-label={t("palette.title")}
            className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="max-h-[50vh] overflow-y-auto p-1.5" role="listbox">
          {shown.length === 0 ? <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t("palette.empty")}</p> : null}
          {groups.map((g) => (
            <div key={g}>
              <div className="label-mono px-2.5 pb-1 pt-2">{g}</div>
              {shown.map((c, i) =>
                c.group !== g ? null : (
                  <div key={c.id} role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onClick={() => run(c)} className={`cursor-pointer rounded-control px-2.5 py-2 text-sm ${i === active ? "bg-muted text-foreground" : "text-muted-foreground"}`}>
                    {c.title}
                  </div>
                ),
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
