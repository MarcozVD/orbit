import { useLayoutEffect, useRef } from "react";
import { asciiMark, rng } from "../lib/orbit-shape.ts";
import { gsap, MEDIA } from "../lib/motion.ts";

const SYSTEMS = ["Windows", "macOS", "Linux"] as const;

/** Heights of the ragged edge (px), fixed so it never shifts between visits. */
const EDGE = (() => {
  const random = rng(5);
  return Array.from({ length: 40 }, () => Math.round(8 + random() * random() * 120));
})();

/** Back to the night: the beta call and the mark, now printed as text, closing the loop with the hero. */
export function Footer() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    const mm = gsap.matchMedia();
    mm.add(MEDIA.motion, () => {
      // Paper back to night: a ragged edge of ASCII blocks grows up out of the footer.
      gsap.from("[data-edge]", {
        scaleY: 0,
        transformOrigin: "bottom center",
        stagger: { each: 0.01, from: "random" },
        ease: "none",
        scrollTrigger: { trigger: section, start: "top bottom", end: "top 60%", scrub: 0.5 },
      });
      // The printed mark types itself in, line by line, as the footer arrives.
      gsap.from("[data-mark-line]", {
        clipPath: "inset(0 100% 0 0)",
        stagger: 0.04,
        ease: "none",
        scrollTrigger: { trigger: section, start: "top 80%", end: "top 20%", scrub: 0.5 },
      });
    });
    return () => mm.revert();
  }, []);

  const lines = asciiMark(64, 24).split("\n");

  return (
    <footer ref={root} id="descarga" className="relative bg-night pt-32 text-frost">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-full flex items-end">
        {EDGE.map((height, i) => (
          <span key={i} data-edge className="flex-1 bg-night font-mono text-[10px] leading-none text-frost-muted/50" style={{ height }}>
            {i % 3 === 0 ? "#" : ""}
          </span>
        ))}
      </div>
      <div className="wrap grid gap-16 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:items-center">
        <div>
          <span className="tag">Beta</span>
          <h2 className="mt-6 text-[clamp(44px,6vw,104px)] font-extralight leading-[0.95] tracking-[-0.045em]">Tu oficio, tu tablero, tu asistente.</h2>
          <p className="mt-6 max-w-lg text-[18px] text-frost-muted">
            La beta abre al terminar la hackatón. Es una app de escritorio y funciona sin cuenta: tus datos se quedan en tu equipo.
          </p>
          <ul aria-label="Sistemas" className="mt-8 flex flex-wrap gap-2">
            {SYSTEMS.map((system) => (
              <li key={system} className="rounded-full border border-night-line px-4 py-2 text-[15px] text-frost">
                {system} <span className="text-frost-muted">· próximamente</span>
              </li>
            ))}
          </ul>
        </div>
        <pre aria-hidden="true" className="ascii justify-self-center text-[clamp(9px,1.15vw,17px)] text-frost/85">
          {lines.map((line, i) => (
            <span key={i} data-mark-line className="block">
              {line || " "}
            </span>
          ))}
        </pre>
      </div>
      <div className="wrap mt-24 flex flex-col gap-4 border-t border-night-line py-8 text-[14px] text-frost-muted md:flex-row md:items-center md:justify-between">
        <p>Orbit · hecho durante la hackatón del 10 al 12 de diciembre de 2026.</p>
        <p>Capturas reales de la app. Tipografía Geist (SIL OFL).</p>
      </div>
    </footer>
  );
}
