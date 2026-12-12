import { gsap, prefersReducedMotion } from "./motion.ts";

/** Room for the floating header so a section title never lands under it. */
const HEADER_ROOM = 84;

/** Longer trips take a little longer, never more than ~1.6 s. */
export function glideDuration(distance: number): number {
  return Math.min(1.6, Math.max(0.6, Math.abs(distance) / 2600));
}

/**
 * In-page links glide instead of jumping (the persona found the jump abrupt). One listener for the
 * whole document; with reduced motion the jump stays instant. Focus moves to the target for keyboard
 * and screen-reader users, and the URL hash still updates.
 */
export function installSmoothAnchors(): () => void {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element | null)?.closest?.("a[href^='#']");
    const hash = link?.getAttribute("href");
    if (!hash || hash === "#") return;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return;
    event.preventDefault();
    const top = target.id === "inicio" ? 0 : target.getBoundingClientRect().top + scrollY - HEADER_ROOM;
    const land = () => {
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    };
    history.pushState(null, "", hash);
    if (prefersReducedMotion()) {
      scrollTo({ top, behavior: "instant" });
      land();
      return;
    }
    gsap.to(window, { scrollTo: { y: top, autoKill: true }, duration: glideDuration(top - scrollY), ease: "power3.inOut", overwrite: true, onComplete: land });
  };
  document.addEventListener("click", onClick);
  return () => document.removeEventListener("click", onClick);
}
