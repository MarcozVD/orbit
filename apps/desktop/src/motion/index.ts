import { gsap } from "gsap";

/**
 * Orbit's motion, in one place (T40, D62). GSAP drives it; durations and easings live here and in the
 * matching CSS variables (`--motion-*`, see `packages/ui/src/styles.css`) so GSAP tweens and the CSS
 * transitions of shadcn's popups feel the same. Only `opacity` and `transform` are animated (the one
 * exception is the sidebar folding, which has to move its neighbour). Everything is skipped under
 * `prefers-reduced-motion`. Each helper returns a cleanup that stops its tween.
 */
export const MOTION = {
  fast: 0.16,
  base: 0.24,
  slow: 0.32,
  ease: { out: "power2.out", inOut: "power2.inOut", in: "power2.in" },
  /** Gap between items of a staggered entrance, and the most that are staggered (the rest appear at once). */
  stagger: 0.035,
  staggerMax: 14,
} as const;

/** True when the person asked the system for less motion. */
export const reducedMotion = (): boolean => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const none = () => undefined;

/** A view entering: a short rise and fade. */
export function enterView(el: Element | null): () => void {
  if (!el || reducedMotion()) return none;
  const tween = gsap.fromTo(el, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: MOTION.base, ease: MOTION.ease.out, clearProps: "opacity,transform" });
  return () => void tween.kill();
}

/** A view leaving: fade and a short drift up. Calls `done` when finished (at once under reduced motion). */
export function exitView(el: Element | null, done: () => void): () => void {
  if (!el || reducedMotion()) {
    done();
    return none;
  }
  const tween = gsap.to(el, { opacity: 0, y: -6, duration: MOTION.fast, ease: MOTION.ease.in, onComplete: done });
  return () => void tween.kill();
}

/** A floating panel (palette, notices, context menu) opening from where it was asked. */
export function popIn(el: Element | null, fromY = -6): () => void {
  if (!el || reducedMotion()) return none;
  const tween = gsap.fromTo(el, { opacity: 0, y: fromY, scale: 0.98 }, { opacity: 1, y: 0, scale: 1, duration: MOTION.fast, ease: MOTION.ease.out, clearProps: "opacity,transform" });
  return () => void tween.kill();
}

/** The sidebar folding to a rail and back. */
export function slideWidth(el: Element | null, to: number): void {
  if (!el) return;
  if (reducedMotion()) {
    gsap.set(el, { width: to });
    return;
  }
  gsap.to(el, { width: to, duration: MOTION.base + 0.02, ease: MOTION.ease.inOut });
}

/**
 * Staggered entrance of everything marked `data-reveal` inside `root`: what is on screen rises in order,
 * what is below the fold rises as it scrolls into view. Marked elements keep their own layout.
 */
export function revealIn(root: Element | null): () => void {
  if (!root || reducedMotion()) return none;
  const items = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
  if (items.length === 0) return none;
  const tweens: gsap.core.Tween[] = [];
  const hidden = new Set<HTMLElement>();
  const rise = (els: HTMLElement[]) => {
    tweens.push(gsap.to(els, { opacity: 1, y: 0, duration: MOTION.base, ease: MOTION.ease.out, stagger: Math.min(MOTION.stagger, 0.4 / Math.max(els.length, 1)), clearProps: "opacity,transform" }));
  };
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((e) => e.isIntersecting).map((e) => e.target as HTMLElement).filter((el) => hidden.delete(el));
      for (const el of visible) observer.unobserve(el);
      if (visible.length) rise(visible);
    },
    { root: null, threshold: 0.05 },
  );
  gsap.set(items, { opacity: 0, y: 10 });
  for (const el of items) {
    hidden.add(el);
    observer.observe(el);
  }
  return () => {
    observer.disconnect();
    for (const t of tweens) t.kill();
    gsap.set(items, { clearProps: "opacity,transform" });
  };
}

/** The element the assistant asked for arrives: it lifts in and is marked for a moment. */
export function arrive(el: HTMLElement): void {
  el.classList.add("orbit-arrived");
  window.setTimeout(() => el.classList.remove("orbit-arrived"), 2800);
  if (reducedMotion()) return;
  gsap.fromTo(el, { autoAlpha: 0, y: 10, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.42, ease: MOTION.ease.out, clearProps: "opacity,visibility,transform" });
}

/**
 * Light/dark switch (T50, item 13). The old per-element colour transition left the relief shadows
 * snapping while borders and surfaces faded, so every control showed a hard black rim for a moment.
 * Now the whole screen cross-fades as one picture (View Transitions, supported by WebView2); where
 * that is missing, or with reduced motion, the theme changes at once.
 */
export function switchTheme(apply: () => void): void {
  const doc = document as Document & { startViewTransition?: (update: () => void) => unknown };
  if (reducedMotion() || typeof doc.startViewTransition !== "function") {
    apply();
    return;
  }
  doc.startViewTransition(apply);
}
