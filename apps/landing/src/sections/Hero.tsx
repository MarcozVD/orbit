import { useLayoutEffect, useRef, useState } from "react";
import { asciiMark } from "../lib/orbit-shape.ts";
import { gsap, prefersReducedMotion } from "../lib/motion.ts";
import { hasWebGL } from "../lib/webgl.ts";
import type { ParticleMark } from "../hero/particle-mark.ts";

const WORD = "Orbit".split("");

/**
 * Hero: Orbit's icon made of ASCII glyphs (persona, T63). The pointer pushes the glyphs; scrolling
 * does not move the page for about two screens: it breaks the mark apart and turns it, while the
 * wordmark spreads sideways and the second line arrives. Without WebGL or with reduced motion it is
 * the same mark printed as text, and the page scrolls normally.
 */
export function Hero() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live] = useState(() => typeof window !== "undefined" && !prefersReducedMotion() && hasWebGL());

  useLayoutEffect(() => {
    const section = root.current;
    const surface = canvas.current;
    if (!section) return;
    const ctx = gsap.context(() => {
      // Copy arrives the same way in both modes: a short rise, from already-legible text.
      gsap.from("[data-hero-in]", { y: 18, opacity: 0, duration: 1.1, ease: "expo.out", stagger: 0.07, delay: 0.25 });
      if (!live || !surface) return;

      // three.js arrives in its own chunk, after the copy has painted.
      let mark: ParticleMark | null = null;
      let cancelled = false;
      const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      // Cached on resize: no layout read on every pointer move.
      let rect = surface.getBoundingClientRect();
      const move = (e: PointerEvent) => {
        const r = rect;
        mark?.pointer({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 });
      };
      const leave = () => mark?.pointer(null);
      const onResize = () => {
        rect = surface.getBoundingClientRect();
        mark?.resize();
      };
      if (fine) {
        section.addEventListener("pointermove", move);
        section.addEventListener("pointerleave", leave);
      }
      window.addEventListener("resize", onResize);

      // Scroll plays with the mark instead of moving the page (pinned ~2 screens).
      const state = { v: 0 };
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: section, start: "top top", end: "+=180%", pin: true, scrub: 0.8, anticipatePin: 1 },
      });
      tl.to(state, { v: 1, duration: 1, onUpdate: () => mark?.progress(state.v) }, 0)
        .to("[data-letter]", { xPercent: (i: number) => (i - 2) * 140, yPercent: (i: number) => (i % 2 ? -1 : 1) * 30, opacity: 0, filter: "blur(10px)", duration: 0.55, ease: "power2.in" }, 0.05)
        .to("[data-hero-a]", { x: () => -window.innerWidth * 0.25, opacity: 0, duration: 0.35 }, 0)
        .fromTo("[data-hero-b]", { x: () => window.innerWidth * 0.3, opacity: 0 }, { x: 0, opacity: 1, duration: 0.4, ease: "power3.out" }, 0.45)
        .to("[data-hero-cue]", { opacity: 0, duration: 0.15 }, 0);

      void import("../hero/particle-mark.ts").then(({ createParticleMark }) => {
        if (cancelled) return;
        const small = window.innerWidth < 768;
        mark = createParticleMark(surface, { start: small ? 1600 : 2500, max: small ? 2400 : 6000, ink: "#e9eef8", accent: "#7da0ff" });
        // HUECO: debug hook for the performance check (particles drawn, read-only); remove after the video.
        (window as unknown as { __orbitMark?: () => number }).__orbitMark = () => mark?.drawn() ?? 0;
        rect = surface.getBoundingClientRect();
        mark.progress(state.v);
        const intro = { v: 0 };
        gsap.to(intro, { v: 1, duration: 2.8, ease: "expo.out", onUpdate: () => mark?.assemble(intro.v) });
      });

      return () => {
        cancelled = true;
        section.removeEventListener("pointermove", move);
        section.removeEventListener("pointerleave", leave);
        window.removeEventListener("resize", onResize);
        mark?.dispose();
      };
    }, section);
    return () => ctx.revert();
  }, [live]);

  return (
    <section ref={root} id="inicio" aria-label="Orbit" className="relative h-[100svh] min-h-[640px] overflow-hidden bg-night">
      {live ? (
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 grid place-items-center">
          <pre className="ascii text-[clamp(7px,1.25vw,15px)] text-frost/80">{asciiMark(64, 28)}</pre>
        </div>
      )}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,var(--color-night)_88%)]" />

      <span className="cross left-4 top-4 -translate-x-1/2 -translate-y-1/2 md:left-8 md:top-8" />
      <span className="cross right-4 top-4 translate-x-1/2 -translate-y-1/2 md:right-8 md:top-8" />
      <span className="cross bottom-4 left-4 -translate-x-1/2 translate-y-1/2 md:bottom-8 md:left-8" />
      <span className="cross bottom-4 right-4 translate-x-1/2 translate-y-1/2 md:bottom-8 md:right-8" />

      <div className="pointer-events-none absolute inset-x-0 top-24 flex justify-between px-6 md:px-14">
        <div className="flex flex-col items-start gap-1.5" data-hero-in>
          <span className="tag">Orbit · app de escritorio</span>
          <span className="tag">Beta 2026</span>
        </div>
        <div className="hidden flex-col items-end gap-1.5 sm:flex" data-hero-in>
          <span className="tag">Se arma según tu oficio</span>
          <span className="tag">Tus datos en tu equipo</span>
          <span className="tag">Con asistente y agentes</span>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 pt-[34vh]">
        <h1 className="display flex select-none text-[clamp(96px,18vw,300px)] font-extralight text-frost" aria-label="Orbit">
          {WORD.map((ch, i) => (
            <span key={i} data-letter className="inline-block will-change-transform">
              {ch}
            </span>
          ))}
        </h1>
        <div className="relative mt-2 h-24 w-full max-w-3xl md:mt-4">
          <p data-hero-a className="absolute inset-x-0 top-0 mx-auto w-fit bg-frost px-3 py-1.5 text-center text-[clamp(15px,1.4vw,20px)] font-medium text-night" data-hero-in>
            Tu trabajo y tus plazos, ordenados por un asistente que conoce tu oficio.
          </p>
          <div data-hero-b className="absolute inset-x-0 top-0 text-center opacity-0">
            <p className="text-[clamp(28px,3.6vw,56px)] font-medium leading-tight tracking-[-0.03em] text-frost">Deja de perseguir fechas.</p>
            <p className="mx-auto mt-3 max-w-xl text-[17px] text-frost-muted">Orbit las calcula con las reglas de tu oficio, te avisa a tiempo y te muestra por qué.</p>
          </div>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-14 flex items-end justify-between gap-6 px-6 md:bottom-16 md:px-14">
        <div className="flex flex-wrap gap-3" data-hero-in>
          <a href="#dentro" className="btn btn-light">
            Ver la app por dentro
          </a>
          <a href="#planes" className="btn btn-outline">
            Planes
          </a>
        </div>
        <p data-hero-cue className="hidden font-mono text-xs uppercase tracking-[0.12em] text-frost-muted md:block" data-hero-in>
          {live ? "Mueve el mouse · desliza para desarmar" : "Desliza"}
        </p>
      </div>
    </section>
  );
}
