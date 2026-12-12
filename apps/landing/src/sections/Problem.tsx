import { useLayoutEffect, useRef } from "react";
import { scattered } from "../data.ts";
import { gsap, MEDIA } from "../lib/motion.ts";

/** Where each fragment rests while scattered (percent of the stage), and the side it flies in from. */
const SPOTS = [
  { left: 8, top: 18, from: -1 },
  { left: 66, top: 12, from: 1 },
  { left: 4, top: 64, from: -1 },
  { left: 70, top: 58, from: 1 },
  { left: 38, top: 80, from: -1 },
] as const;

/**
 * The problem: deadlines scattered in five places. The fragments fly in from the sides (not from
 * below), drift, then collapse into a single orbit while the answer takes their place.
 */
export function Problem() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    const mm = gsap.matchMedia();
    mm.add(MEDIA.motion, () => {
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: section, start: "top top", end: "+=160%", pin: true, scrub: 0.7 },
      });
      tl.from("[data-frag]", {
        x: (i: number) => (SPOTS[i]?.from ?? 1) * window.innerWidth * 0.7,
        rotate: (i: number) => (i % 2 ? 8 : -8),
        opacity: 0,
        duration: 0.35,
        stagger: 0.06,
        ease: "power3.out",
      })
        .from("[data-problem-q]", { opacity: 0, y: 30, duration: 0.2 }, 0.1)
        .to("[data-frag]", { left: "50%", top: "50%", xPercent: -50, yPercent: -50, scale: 0.2, opacity: 0, rotate: 0, duration: 0.3, stagger: 0.03, ease: "power2.in" }, 0.62)
        .to("[data-problem-q]", { opacity: 0, x: () => -window.innerWidth * 0.2, duration: 0.18 }, 0.62)
        .fromTo("[data-problem-a]", { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.25, ease: "power3.out" }, 0.82);
    });
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} id="problema" aria-labelledby="problema-titulo" className="relative overflow-hidden bg-night">
      <div className="wrap relative flex min-h-[100svh] flex-col justify-center py-24">
        <div data-problem-q className="relative z-10 mx-auto max-w-3xl text-center">
          <h2 id="problema-titulo" className="text-[clamp(36px,5.2vw,80px)] font-light leading-[1.02] tracking-[-0.035em] text-frost">
            Tus plazos viven en cinco sitios distintos.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[18px] text-frost-muted">Y el que se te olvida es justo el que vence.</p>
        </div>

        {/* Scattered fragments: a list for screen readers, a field of boxes on screen. */}
        <ul aria-label="Dónde se pierden hoy las fechas" className="pointer-events-none mt-12 grid gap-3 sm:grid-cols-2 [@media(prefers-reduced-motion:no-preference)]:absolute [@media(prefers-reduced-motion:no-preference)]:inset-0 [@media(prefers-reduced-motion:no-preference)]:mt-0 [@media(prefers-reduced-motion:no-preference)]:block">
          {scattered.map((text, i) => (
            <li
              key={text}
              data-frag
              style={{ left: `${SPOTS[i]?.left ?? 0}%`, top: `${SPOTS[i]?.top ?? 0}%` }}
              className="w-fit border border-night-line bg-night-2 px-5 py-4 font-mono text-[clamp(15px,1.25vw,20px)] text-frost [@media(prefers-reduced-motion:no-preference)]:absolute"
            >
              <span aria-hidden="true" className="mr-2 text-accent-bright">
                {["#", "+", "*", "%", "0"][i]}
              </span>
              {text}
            </li>
          ))}
        </ul>

        <div data-problem-a className="z-10 mx-auto mt-12 max-w-3xl text-center [@media(prefers-reduced-motion:no-preference)]:absolute [@media(prefers-reduced-motion:no-preference)]:inset-x-0 [@media(prefers-reduced-motion:no-preference)]:top-1/2 [@media(prefers-reduced-motion:no-preference)]:mt-0 [@media(prefers-reduced-motion:no-preference)]:-translate-y-1/2 [@media(prefers-reduced-motion:no-preference)]:opacity-0">
          <p aria-hidden="true" className="ascii mb-6 text-[18px] text-accent-bright">( · )</p>
          <p className="text-[clamp(32px,4.4vw,68px)] font-light leading-[1.04] tracking-[-0.035em] text-frost">
            Orbit los junta en un tablero que <span className="font-medium">habla tu oficio</span>.
          </p>
          <p className="mx-auto mt-5 max-w-xl text-[18px] text-frost-muted">Cada fecha con su cálculo, cada aviso a tiempo, y un asistente que te escucha.</p>
        </div>
      </div>
    </section>
  );
}
