import { Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../i18n.ts";
import { usePendingNotices } from "../notify/pending.ts";
import { popIn } from "./motion.ts";

/**
 * The bell of the top bar: what waits for the person. HUECO: T35 moves the approvals (what the
 * Bandeja held) into this panel; today it lists the notices that ask for an answer.
 */
export function NoticesPopover() {
  const pending = usePendingNotices();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => (open ? popIn(panel.current) : undefined), [open]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button type="button" aria-label={t("top.notices")} aria-expanded={open} onClick={() => setOpen((v) => !v)} className="relative flex size-8 cursor-pointer items-center justify-center rounded-control text-muted-foreground hover:bg-muted hover:text-foreground">
        <Bell className="size-4" strokeWidth={1.75} />
        {pending.length > 0 ? <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-accent" aria-hidden /> : null}
      </button>
      {open ? (
        <div ref={panel} role="dialog" aria-label={t("top.notices")} className="absolute right-0 top-full z-50 mt-2 w-80 rounded-card border border-border bg-surface p-3">
          <h2 className="label-mono mb-2">{pending.length > 0 ? t("top.noticesPending") : t("top.notices")}</h2>
          {pending.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("top.noticesEmpty")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {pending.map((n) => (
                <li key={n.id} className="rounded-control border border-border bg-background p-2 text-sm">
                  {n.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
