import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

export { gsap, ScrollTrigger };

/** The person asked the system for less motion: no pinning, no scrubbing, no particles in flight. */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Breakpoints the choreography keys on (gsap.matchMedia conditions). */
export const MEDIA = {
  motion: "(prefers-reduced-motion: no-preference)",
  wide: "(min-width: 900px)",
} as const;
