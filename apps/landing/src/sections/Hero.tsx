import { ArrowDown, ArrowRight, Pause, Play } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { asciiMark } from "../lib/orbit-shape.ts";
import { gsap, prefersReducedMotion } from "../lib/motion.ts";
import { hasWebGL } from "../lib/webgl.ts";
import type { ParticleMark } from "../hero/particle-mark.ts";

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const [live, setLive] = useState(() => typeof window !== "undefined" && !prefersReducedMotion() && hasWebGL());

  const engine = useRef<ParticleMark | null>(null);
  useLayoutEffect(() => engine.current?.pause(paused), [paused]);
  useLayoutEffect(() => {
    const section = root.current;
    const surface = canvas.current;
    if (!section) return;
    const ctx = gsap.context(() => {
      if (!live || !surface) return;
      gsap.from("[data-hero-in]", { y: 18, opacity: 0, duration: 1.1, ease: "expo.out", stagger: 0.07, delay: 0.25 });

      // three.js arrives in its own chunk, after the copy has painted.
      let mark: ParticleMark | null = null;
      let tween: gsap.core.Tween | undefined;
      let cancelled = false;
      const move = (e: PointerEvent) => {
        if (e.target !== surface) {
          mark?.pointer(null);
          return;
        }
        const r = surface.getBoundingClientRect();
        if (!r.width || !r.height) return;
        mark?.pointer({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 });
      };
      const leave = () => mark?.pointer(null);
      const onResize = () => {
        mark?.resize();
      };
      const release = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") leave();
      };
      section.addEventListener("pointermove", move);
      section.addEventListener("pointerdown", move);
      section.addEventListener("pointerup", release);
      section.addEventListener("pointercancel", leave);
      section.addEventListener("pointerleave", leave);
      window.addEventListener("resize", onResize);
      window.addEventListener("blur", leave);

      // Scroll plays with the mark instead of moving the page (short pin).
      const state = { v: 0 };
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: section, start: "top top", end: "+=55%", pin: true, scrub: 0.8, anticipatePin: 1 },
      });
      tl.to(state, { v: 1, duration: 1, onUpdate: () => mark?.progress(state.v) }, 0)
        .to("[data-hero-a]", { xPercent: -20, opacity: 0, duration: 0.32 }, 0)
        .fromTo("[data-hero-b]", { x: 60, opacity: 0 }, { x: 0, opacity: 1, duration: 0.4, ease: "power3.out" }, 0.32)
        .to("[data-hero-cue]", { opacity: 0, duration: 0.15 }, 0);

      void import("../hero/particle-mark.ts").then(({ createParticleMark }) => {
        if (cancelled) return;
        const small = window.innerWidth < 768;
        mark = createParticleMark(surface, { start: small ? 2400 : 5100, max: small ? 2500 : 5400, ink: "#8a8a8a", accent: "#f2f2f2" });
        engine.current = mark;
        mark.progress(state.v);
        const intro = { v: 0 };
        tween = gsap.to(intro, { v: 1, duration: 1.8, ease: "expo.out", onUpdate: () => mark?.assemble(intro.v) });
      }).catch(() => {
        if (!cancelled) setLive(false);
      });

      return () => {
        tween?.kill();
        cancelled = true;
        section.removeEventListener("pointermove", move);
        section.removeEventListener("pointerdown", move);
        section.removeEventListener("pointerup", release);
        section.removeEventListener("pointercancel", leave);
        section.removeEventListener("pointerleave", leave);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("blur", leave);
        engine.current = null;
        mark?.dispose();
      };
    }, section);
    return () => ctx.revert();
  }, [live]);

  return (
    <section ref={root} id="inicio" aria-label="Orbit" className="orbit-hero">
      {live ? (
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      ) : (
        <pre aria-hidden="true" className="ascii orbit-static">{asciiMark(64, 28)}</pre>
      )}
      <div className="orbit-copy">
        <div className="relative">
          <div data-hero-a>
            <p className="orbit-status" data-hero-in>Beta para Windows</p>
            <h1 data-hero-in>Orbit</h1>
            <p className="orbit-summary" data-hero-in>
              Organiza tareas, proyectos y plazos con un asistente que conoce tu oficio.
            </p>
          </div>
          <div data-hero-b className="absolute inset-0 flex flex-col justify-center opacity-0">
            <p className="text-[clamp(32px,4vw,68px)] font-medium leading-[1.04] tracking-[-0.05em]">Deja de perseguir fechas.</p>
            <p className="orbit-summary">Orbit calcula tus plazos, te avisa a tiempo y te muestra cómo llegó a cada fecha.</p>
          </div>
        </div>
        <div className="mt-7 flex flex-wrap gap-3" data-hero-in>
          <a href="#dentro" className="btn btn-accent">Ver la app <ArrowRight size={18} /></a>
          <a href="#problema" className="btn btn-outline">Ver video</a>
        </div>
      </div>
      <div className="orbit-controls">
        <span data-hero-cue className="flex items-center gap-3"><ArrowDown size={16} /> Explorar Orbit</span>
        {live && (
          <button type="button" aria-label={paused ? "Activar animación" : "Pausar animación"}
            className="grid size-10 cursor-pointer place-items-center rounded-full border border-frost/25 hover:bg-frost/10"
            onClick={() => { if (engine.current) setPaused(!paused); }}>
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        )}
      </div>
    </section>
  );
}
