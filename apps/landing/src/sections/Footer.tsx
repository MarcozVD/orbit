import { useEffect, useLayoutEffect, useRef } from "react";
import { asciiMark, rng } from "../lib/orbit-shape.ts";
import { REPO_URL } from "../lib/base.ts";
import { gsap, MEDIA, ScrollTrigger } from "../lib/motion.ts";

const SYSTEMS = ["Windows", "macOS", "Linux"] as const;
const TITLE = "Tu oficio, tu tablero, tu asistente.";
/** The ticker at the foot: the trades Orbit speaks today and the promise of more. */
const TICKER = ["Abogado", "Contador", "Médica", "Estudiante", "Tu oficio", "Vencimientos con su cálculo", "Voz", "Todo local"];
const MARK_COLS = 64;
const MARK_ROWS = 24;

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
      // The headline rises word by word, then the systems drop in one after another.
      const intro = gsap.timeline({ scrollTrigger: { trigger: section, start: "top 65%" } });
      intro
        .from("[data-foot-word]", { yPercent: 110, rotate: 4, duration: 0.9, stagger: 0.06, ease: "expo.out" })
        .from("[data-foot-fade]", { y: 24, opacity: 0, duration: 0.7, stagger: 0.08, ease: "power3.out" }, "-=0.5")
        .from("[data-system]", { y: -16, opacity: 0, duration: 0.5, stagger: 0.08, ease: "back.out(2)" }, "-=0.4");
      // The ticker runs on its own and leans into the direction of the scroll.
      const ticker = gsap.to("[data-ticker]", { xPercent: -50, duration: 38, ease: "none", repeat: -1 });
      ScrollTrigger.create({
        trigger: section,
        start: "top bottom",
        end: "bottom top",
        onUpdate: (self) => gsap.to(ticker, { timeScale: 1 + Math.min(6, Math.abs(self.getVelocity()) / 300), duration: 0.2, overwrite: true, onComplete: () => void gsap.to(ticker, { timeScale: 1, duration: 1.2 }) }),
      });
    });
    return () => mm.revert();
  }, []);

  // Alive once it arrives: the moon orbits the printed mark, the mark leans towards the pointer and
  // the ticker runs. Paused off screen; nothing of this runs with reduced motion.
  const mark = useRef<HTMLPreElement>(null);
  useEffect(() => {
    const section = root.current;
    const pre = mark.current;
    if (!section || !pre || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rows = Array.from(pre.querySelectorAll<HTMLElement>("[data-mark-line]"));
    let on = false;
    let raf = 0;
    let last = 0;
    let angle = -0.5;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 70) return; // ~14 frames a second is enough for text and costs nothing.
      angle += ((now - last) / 1000) * 0.9;
      last = now;
      const text = asciiMark(MARK_COLS, MARK_ROWS, angle).split("\n");
      rows.forEach((row, i) => {
        const line = text[i] || " ";
        if (row.textContent !== line) row.textContent = line;
      });
    };
    const io = new IntersectionObserver(([entry]) => {
      on = Boolean(entry?.isIntersecting);
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(frame);
    });
    io.observe(pre);
    const tiltX = gsap.quickTo(pre, "rotateX", { duration: 0.8, ease: "power3.out" });
    const tiltY = gsap.quickTo(pre, "rotateY", { duration: 0.8, ease: "power3.out" });
    gsap.set(pre, { transformPerspective: 900 });
    const onMove = (event: PointerEvent) => {
      const box = section.getBoundingClientRect();
      tiltY(((event.clientX - box.left) / box.width - 0.5) * 22);
      tiltX(-((event.clientY - box.top) / box.height - 0.5) * 16);
    };
    const onLeave = () => {
      tiltX(0);
      tiltY(0);
    };
    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerleave", onLeave);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const lines = asciiMark(MARK_COLS, MARK_ROWS).split("\n");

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
          <span data-foot-fade className="tag">Beta</span>
          <h2 aria-label={TITLE} className="mt-6 text-[clamp(44px,6vw,104px)] font-extralight leading-[0.95] tracking-[-0.045em]">
            {TITLE.split(" ").map((word, i) => (
              <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                <span data-foot-word className="inline-block">{word}&nbsp;</span>
              </span>
            ))}
          </h2>
          <p data-foot-fade className="mt-6 max-w-lg text-[18px] text-frost-muted">
            La beta abre al terminar la hackatón. Es una app de escritorio y funciona sin cuenta: tus datos se quedan en tu equipo.
          </p>
          <ul aria-label="Sistemas" className="mt-8 flex flex-wrap gap-2">
            {SYSTEMS.map((system) => (
              <li key={system} data-system className="rounded-full border border-night-line px-4 py-2 text-[15px] text-frost">
                {system} <span className="text-frost-muted">· próximamente</span>
              </li>
            ))}
          </ul>
          <a data-foot-fade href={REPO_URL} target="_blank" rel="noreferrer" className="btn btn-light mt-8">
            Ver el proyecto en GitHub
          </a>
        </div>
        <pre ref={mark} aria-hidden="true" className="ascii justify-self-center will-change-transform text-[clamp(9px,1.15vw,17px)] text-frost/85">
          {lines.map((line, i) => (
            <span key={i} data-mark-line className="block">
              {line || " "}
            </span>
          ))}
        </pre>
      </div>
      <div aria-hidden="true" className="mt-24 overflow-hidden border-y border-night-line py-5">
        <div data-ticker className="flex w-max whitespace-nowrap font-mono text-[clamp(18px,2.4vw,34px)] uppercase tracking-[0.08em] text-frost/70">
          {[0, 1].map((copy) => (
            <span key={copy} className="flex gap-10 pr-10">
              {TICKER.map((word) => (
                <span key={word} className="flex items-center gap-10">
                  {word}
                  <span className="text-accent-bright">✦</span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>
      <div className="wrap flex flex-col gap-4 py-8 text-[14px] text-frost-muted md:flex-row md:items-center md:justify-between">
        <p>Orbit · hecho durante la hackatón del 10 al 12 de diciembre de 2026.</p>
        <p>Capturas reales de la app; el asistente en vivo es un ejemplo simulado con sus componentes. Tipografía Geist (SIL OFL).</p>
      </div>
    </footer>
  );
}
