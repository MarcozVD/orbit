import { useEffect, useRef, type ElementType, type ReactNode } from "react";
import { CheckCheck } from "lucide-react";
import { cn } from "../lib/utils";

/**
 * Pricing Section from 21st.dev (id 6247), see `CREDITS.md`. Same structure as the original: a row
 * of plan cards with name, description, price that rolls when it changes, an action, a list of
 * headline features with icons and an "includes" list; the middle plan stands out. Adapted to
 * Orbit: Mono tokens and relief (no blue glow, no radial gradient), sizes for an app, and the price
 * roll done without NumberFlow (one more dependency for one number). The monthly / yearly switch is
 * left out: Orbit has no yearly prices (D49) and the card must not invent one.
 */
export interface PricingPlan {
  id: string;
  name: string;
  description: string;
  price: number;
  /** Text after the price, e.g. "USD al mes". */
  unit: string;
  /** Small line under the price. */
  note?: ReactNode;
  features: { text: string; icon: ElementType }[];
  includesTitle: string;
  includes: string[];
  highlight?: boolean;
  action: ReactNode;
  /** Extra control inside the card (e.g. team size). */
  extra?: ReactNode;
}

/** The number rolls to its new value (reduced motion: it just changes). */
function RollingNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current;
    shown.current = value;
    if (from === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = String(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 360);
      const eased = 1 - (1 - p) ** 3;
      el.textContent = String(Math.round(from + (value - from) * eased));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span ref={ref}>{value}</span>;
}

export function PricingSection({ plans, className }: { plans: PricingPlan[]; className?: string }) {
  return (
    <ul className={cn("grid gap-4 md:grid-cols-3", className)}>
      {plans.map((plan) => (
        <li
          key={plan.id}
          data-reveal
          className={cn(
            "flex flex-col rounded-card border p-5",
            plan.highlight ? "border-foreground/30 bg-surface-2 relief-hover" : "border-border bg-surface-2 relief",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[16px] font-semibold">{plan.name}</h3>
          </div>
          <p className="mt-1.5 min-h-10 text-[13px] leading-relaxed text-muted-foreground">{plan.description}</p>
          <div className="mt-4 flex items-baseline gap-1.5">
            <span className="text-[34px] font-semibold leading-none tracking-tight tabular-nums">
              <RollingNumber value={plan.price} />
            </span>
            <span className="text-[13px] text-muted-foreground">{plan.unit}</span>
          </div>
          {plan.note ? <div className="mt-1.5 text-xs text-muted-foreground">{plan.note}</div> : null}
          {plan.extra ? <div className="mt-3">{plan.extra}</div> : null}
          <div className="mt-4">{plan.action}</div>
          <ul className="mt-5 space-y-2.5 border-t border-border pt-4">
            {plan.features.map((f) => (
              <li key={f.text} className="flex items-center gap-2.5 text-[13px]">
                <f.icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                {f.text}
              </li>
            ))}
          </ul>
          <div className="mt-5 space-y-2 border-t border-border pt-4">
            <p className="text-xs font-medium text-muted-foreground">{plan.includesTitle}</p>
            <ul className="space-y-1.5">
              {plan.includes.map((text) => (
                <li key={text} className="flex items-start gap-2 text-[13px]">
                  <CheckCheck className="mt-0.5 size-3.5 shrink-0 text-ok" />
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ul>
  );
}
