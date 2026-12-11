import { useLayoutEffect, useRef, useState } from "react";
import { Liquid } from "liquid-gooey";
import { cn } from "../lib/utils";
import { usePrefersReducedMotion } from "./reduced-motion";

export interface GooeyOption<T extends string> {
  value: T;
  label: string;
}

/**
 * A segmented selector whose selection is a drop of liquid that follows the choice (liquid-gooey,
 * "Move", MIT; see `CREDITS.md`). The buttons are plain, focusable and keep their ARIA state; the
 * liquid is only the background. With reduced motion the selection is a flat block with no goo.
 */
export function GooeySegmented<T extends string>({ options, value, onChange, label, className }: { options: GooeyOption<T>[]; value: T; onChange: (value: T) => void; label: string; className?: string }) {
  const reduced = usePrefersReducedMotion();
  const group = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ x: 0, w: 0, h: 0 });
  const [fill, setFill] = useState("");

  useLayoutEffect(() => {
    const measure = () => {
      const el = group.current?.querySelector<HTMLElement>('[aria-checked="true"]');
      if (el) setBox({ x: el.offsetLeft, w: el.offsetWidth, h: el.offsetHeight });
      setFill(getComputedStyle(document.documentElement).getPropertyValue("--accent").trim());
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (group.current) observer.observe(group.current);
    return () => observer.disconnect();
  }, [value, options.length]);

  const buttons = options.map((o) => (
    <button
      key={o.value}
      type="button"
      role="radio"
      aria-checked={o.value === value}
      onClick={() => onChange(o.value)}
      className={cn("relative z-10 cursor-pointer rounded-control px-4 py-1.5 text-sm font-medium transition-colors", o.value === value ? "text-accent-foreground" : "text-muted-foreground hover:text-foreground", reduced && o.value === value && "bg-accent")}
    >
      {o.label}
    </button>
  ));

  return (
    <div ref={group} role="radiogroup" aria-label={label} className={cn("relative inline-flex gap-1 rounded-card border border-border bg-surface p-1", className)}>
      {reduced || box.w === 0 ? (
        buttons
      ) : (
        <>
          <div className="pointer-events-none absolute inset-0 p-1" aria-hidden>
            <Liquid fill={fill || "currentColor"} blur={4} contrast={14}>
              <Liquid.Item effect="move" move={{ springiness: 0.55, wobble: 0.35, stretch: 0.25, trail: 0.2 }}>
                <div style={{ width: box.w, height: box.h, borderRadius: 8, transform: `translateX(${box.x - 4}px)` }} />
              </Liquid.Item>
            </Liquid>
          </div>
          {buttons}
        </>
      )}
    </div>
  );
}
