import { useLayoutEffect, useMemo, useRef } from "react";
import { GLYPHS, rng } from "../lib/orbit-shape.ts";
import { gsap, MEDIA } from "../lib/motion.ts";

const COLS = 16;
const ROWS = 9;

/**
 * The change of world (persona: "la pantalla se rompe y cambia de color… con los códigos"):
 * the night breaks into ASCII tiles that glitch, then fall away to reveal the paper underneath.
 * Reduced motion: a plain band, no tiles.
 */
export function Shatter() {
  const root = useRef<HTMLElement>(null);
  const tiles = useMemo(() => {
    const random = rng(42);
    return Array.from({ length: COLS * ROWS }, () => GLYPHS[Math.floor(random() * GLYPHS.length)]);
  }, []);

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    const mm = gsap.matchMedia();
    mm.add(MEDIA.motion, () => {
      const cells = gsap.utils.toArray<HTMLElement>("[data-tile]", section);
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: section, start: "top top", end: "+=130%", pin: true, scrub: 0.6 },
      });
      // 1. The crack: tiles jitter out of the grid and some flash the accent.
      tl.to(cells, {
        x: () => gsap.utils.random(-14, 14),
        y: () => gsap.utils.random(-10, 10),
        duration: 0.2,
        stagger: { each: 0.002, from: "random" },
      })
        .to(cells, { color: "#7da0ff", duration: 0.08, stagger: { each: 0.003, from: "random" } }, 0.05)
        // 2. They fall away, centre first, revealing the paper.
        .to(cells, {
          yPercent: () => gsap.utils.random(60, 220),
          rotate: () => gsap.utils.random(-40, 40),
          opacity: 0,
          duration: 0.45,
          stagger: { each: 0.004, from: "center", grid: [ROWS, COLS] },
          ease: "power2.in",
        }, 0.25)
        .from("[data-shatter-text]", { scale: 0.92, opacity: 0, filter: "blur(8px)", duration: 0.3, ease: "power3.out" }, 0.55);
    });
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} aria-labelledby="dentro-intro" className="paper relative h-[60svh] overflow-hidden bg-paper text-ink [@media(prefers-reduced-motion:no-preference)]:h-[100svh]">
      <div className="absolute inset-0 grid place-items-center px-6">
        <div data-shatter-text className="text-center">
          <span className="tag">La app</span>
          <h2 id="dentro-intro" className="display mt-6 text-[clamp(56px,10vw,150px)] text-ink">
            Ahora, por dentro.
          </h2>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden [@media(prefers-reduced-motion:no-preference)]:grid"
        style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)` }}
      >
        {tiles.map((g, i) => (
          <span key={i} data-tile className="grid place-items-center bg-night font-mono text-[clamp(14px,1.6vw,24px)] text-frost-muted/60 outline outline-1 outline-night">
            {g}
          </span>
        ))}
      </div>
    </section>
  );
}
