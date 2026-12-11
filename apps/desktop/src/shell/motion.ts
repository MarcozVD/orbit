import { gsap } from "gsap";

/** True when the person asked the system for less motion: every animation here is skipped then. */
export const reducedMotion = (): boolean => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Motion of the shell (T32), with GSAP: short, only `opacity` and `transform` (nothing animates
 * layout), and skipped under reduced motion. Each returns a cleanup that stops the tween.
 */

/** A view entering: a short rise and fade. */
export function enterView(el: Element | null): () => void {
  if (!el || reducedMotion()) return () => undefined;
  const tween = gsap.fromTo(el, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.18, ease: "power2.out", clearProps: "opacity,transform" });
  return () => void tween.kill();
}

/** A floating panel (palette, notices, context menu) opening from where it was asked. */
export function popIn(el: Element | null, fromY = -6): () => void {
  if (!el || reducedMotion()) return () => undefined;
  const tween = gsap.fromTo(el, { opacity: 0, y: fromY, scale: 0.98 }, { opacity: 1, y: 0, scale: 1, duration: 0.16, ease: "power2.out", clearProps: "opacity,transform" });
  return () => void tween.kill();
}

/** The sidebar folding to a rail and back. */
export function slideWidth(el: Element | null, to: number): void {
  if (!el) return;
  if (reducedMotion()) {
    gsap.set(el, { width: to });
    return;
  }
  gsap.to(el, { width: to, duration: 0.26, ease: "power2.inOut" });
}
