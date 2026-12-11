import type { ReactNode } from "react";
import { BorderBeam } from "border-beam";
import { usePrefersReducedMotion } from "./reduced-motion";

/**
 * A travelling beam around its child, from libraries.dev (Border Beam, MIT; see `CREDITS.md`). It is
 * on only while `active` (the assistant is listening, a new deadline arrived) and never when the
 * person asked for less motion: then the child is shown as is.
 */
export function Beam({ active, dark, size = "md", className, children }: { active: boolean; dark?: boolean; size?: "sm" | "md" | "line"; className?: string; children: ReactNode }) {
  const reduced = usePrefersReducedMotion();
  if (!active || reduced) return <div className={className}>{children}</div>;
  return (
    <BorderBeam size={size} colorVariant="ocean" theme={(dark ?? document.documentElement.classList.contains("dark")) ? "dark" : "light"} className={className}>
      {children}
    </BorderBeam>
  );
}
