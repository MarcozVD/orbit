import { useLayoutEffect, useMemo, useRef } from "react";
import { trades } from "../data.ts";
import { GLYPHS, rng } from "../lib/orbit-shape.ts";
import { gsap, MEDIA } from "../lib/motion.ts";

/** A faint field of glyphs behind each panel, like the ASCII forest behind Guardbase's mountain. */
function GlyphField({ seed }: { seed: number }) {
  const text = useMemo(() => {
    const random = rng(seed);
    return Array.from({ length: 18 }, (_, r) =>
      Array.from({ length: 46 }, (_, c) => (random() < 0.18 + (r / 18) * 0.5 - Math.abs(c - 23) / 90 ? GLYPHS[Math.floor(random() * 4)] : " ")).join(""),
    ).join("\n");
  }, [seed]);
  return (
    <pre aria-hidden="true" data-field className="ascii pointer-events-none absolute bottom-0 right-0 text-[clamp(12px,1.1vw,18px)] text-accent-bright/25">
      {text}
    </pre>
  );
}

/**
 * The trades, sideways (persona: "no todo el scroll es lineal hacia abajo"): scrolling down moves a
 * track to the left, one trade per panel. Reduced motion or narrow screens: a plain vertical list.
 */
export function Trades() {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const section = root.current;
    const rail = track.current;
    if (!section || !rail) return;
    const mm = gsap.matchMedia();
    mm.add(`${MEDIA.motion} and ${MEDIA.wide}`, () => {
      const distance = () => rail.scrollWidth - window.innerWidth;
      const move = gsap.to(rail, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: { trigger: section, start: "top top", end: () => `+=${distance()}`, pin: true, scrub: 0.8, invalidateOnRefresh: true },
      });
      // Inside each panel, the name slides against the direction of travel and the field wipes in.
      gsap.utils.toArray<HTMLElement>("[data-panel]", section).forEach((panel) => {
        const opts = { containerAnimation: move, trigger: panel, start: "left right", end: "center center", scrub: true };
        gsap.from(panel.querySelector("[data-name]"), { xPercent: 40, opacity: 0.1, ease: "none", scrollTrigger: opts });
        gsap.from(panel.querySelector("[data-field]"), { clipPath: "inset(0 0 0 100%)", ease: "none", scrollTrigger: opts });
      });
    });
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} id="oficios" aria-labelledby="oficios-titulo" className="relative overflow-hidden bg-night">
      <div ref={track} className="flex flex-col [@media(min-width:900px)_and_(prefers-reduced-motion:no-preference)]:h-[100svh] [@media(min-width:900px)_and_(prefers-reduced-motion:no-preference)]:w-max [@media(min-width:900px)_and_(prefers-reduced-motion:no-preference)]:flex-row">
        <div className="relative flex shrink-0 flex-col justify-center px-[clamp(20px,6vw,96px)] py-24 [@media(min-width:900px)]:w-[56vw]">
          <span className="tag w-fit">Para quién</span>
          <h2 id="oficios-titulo" className="mt-6 text-[clamp(44px,6.4vw,112px)] font-light leading-[0.95] tracking-[-0.04em] text-frost">
            Por ahora, 4 oficios.
            <br />
            <span className="text-frost-muted">Pensado para muchos más.</span>
          </h2>
          <p className="mt-8 max-w-lg text-[18px] text-frost-muted">
            Orbit se arma con módulos compartidos, así que cada profesión nueva llega con su vocabulario y sus reglas sin rehacer la app.
          </p>
          <p aria-hidden="true" className="mt-10 hidden font-mono text-xs uppercase tracking-[0.12em] text-frost-muted [@media(min-width:900px)_and_(prefers-reduced-motion:no-preference)]:block">
            Sigue bajando → los oficios pasan de lado
          </p>
        </div>

        {trades.map((trade, i) => (
          <article
            key={trade.name}
            data-panel
            aria-labelledby={`oficio-${i}`}
            className="relative flex shrink-0 flex-col justify-center overflow-hidden border-t border-night-line px-[clamp(20px,5vw,80px)] py-20 [@media(min-width:900px)]:w-[68vw] [@media(min-width:900px)]:border-l [@media(min-width:900px)]:border-t-0"
          >
            <GlyphField seed={11 + i * 7} />
            <h3 id={`oficio-${i}`} data-name className="relative text-[clamp(64px,10vw,180px)] font-extralight leading-[0.9] tracking-[-0.045em] text-frost">
              {trade.name}
            </h3>
            <ul aria-label={`Espacios de ${trade.name}`} className="relative mt-8 flex flex-wrap gap-2">
              {trade.spaces.map((space) => (
                <li key={space} className="tag">
                  {space}
                </li>
              ))}
            </ul>
            <p className="relative mt-6 max-w-xl text-[clamp(18px,1.5vw,22px)] leading-snug text-frost">{trade.line}</p>
            <p className="relative mt-4 max-w-xl text-[17px] text-frost-muted">
              Le dices: <span className="text-frost">{trade.example}</span>
            </p>
          </article>
        ))}

        <div className="relative flex shrink-0 flex-col justify-center border-t border-night-line px-[clamp(20px,6vw,96px)] py-24 [@media(min-width:900px)]:w-[50vw] [@media(min-width:900px)]:border-l [@media(min-width:900px)]:border-t-0">
          <p aria-hidden="true" className="ascii text-[22px] text-accent-bright">( · ) + ?</p>
          <p className="mt-6 text-[clamp(36px,4.4vw,72px)] font-light leading-[1] tracking-[-0.035em] text-frost">¿Tu profesión no está?</p>
          <p className="mt-5 max-w-md text-[18px] text-frost-muted">Vienen más. Mientras tanto, cuéntale a Orbit a qué te dedicas y elige el oficio más cercano.</p>
        </div>
      </div>
    </section>
  );
}
