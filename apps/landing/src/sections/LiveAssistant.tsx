import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { asset } from "../lib/base.ts";
import { gsap, MEDIA } from "../lib/motion.ts";

const POINTS = [
  { title: "Hablas, no llenas formularios", body: "Cuentas lo que te llegó con tus palabras. El orbe muestra si escucha, busca o calcula." },
  { title: "Te dice de dónde sale la fecha", body: "Toca «Ver cálculo»: días contados, días excluidos y la norma." },
  { title: "Nada se guarda sin tu sí", body: "Propone el ítem y el bloque; tú decides si lo agrega." },
];

/**
 * The assistant while it talks: not a capture but the app's own components (`@orbit/ui`) running
 * inside the page, in an iframe so the app's look stays exact. The frame only plays on screen.
 */
export function LiveAssistant() {
  const root = useRef<HTMLElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      const data: unknown = event.data;
      if (data && typeof data === "object" && (data as { orbitDemo?: unknown }).orbitDemo === "ready") {
        setReady(true);
        const el = frame.current;
        if (el) el.contentWindow?.postMessage({ orbitDemo: el.getBoundingClientRect().top < innerHeight ? "play" : "pause" }, location.origin);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Play the conversation only while the frame is visible (saves the GPU for the rest of the page).
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const post = (play: boolean) => el.contentWindow?.postMessage({ orbitDemo: play ? "play" : "pause" }, location.origin);
    const io = new IntersectionObserver(([entry]) => post(Boolean(entry?.isIntersecting)), { threshold: 0.2 });
    io.observe(el);
    const onLoad = () => post(el.getBoundingClientRect().top < innerHeight);
    el.addEventListener("load", onLoad);
    return () => {
      io.disconnect();
      el.removeEventListener("load", onLoad);
    };
  }, []);

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    const mm = gsap.matchMedia();
    mm.add(MEDIA.motion, () => {
      gsap.from("[data-live-window]", {
        y: 140,
        rotateY: -16,
        rotateX: 6,
        transformPerspective: 1600,
        opacity: 0.4,
        ease: "none",
        scrollTrigger: { trigger: section, start: "top bottom", end: "top 20%", scrub: 0.7 },
      });
      gsap.from("[data-live-point]", {
        x: -60,
        opacity: 0,
        stagger: 0.12,
        duration: 0.9,
        ease: "power3.out",
        scrollTrigger: { trigger: "[data-live-points]", start: "top 80%" },
      });
    }, section);
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} id="asistente" aria-labelledby="asistente-titulo" className="paper relative overflow-hidden bg-paper pb-32 text-ink">
      <div className="wrap grid items-center gap-14 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div>
          <p className="tag">El asistente, en vivo</p>
          <h2 id="asistente-titulo" className="mt-5 text-[clamp(36px,5vw,76px)] font-light leading-[1] tracking-[-0.04em]">
            Le hablas. <em className="font-normal not-italic text-accent">Te contesta</em> con la fecha y su porqué.
          </h2>
          <p className="mt-6 max-w-lg text-[18px] text-muted">
            Esto no es una captura: son las piezas de la app funcionando aquí mismo. Toca «Ver cálculo» o el orbe para repetirlo.
          </p>
          <ul data-live-points className="mt-10 space-y-6">
            {POINTS.map((point, i) => (
              <li key={point.title} data-live-point className="flex gap-4">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border border-line bg-surface font-mono text-[14px] text-accent">{i + 1}</span>
                <div>
                  <p className="text-[17px] font-semibold">{point.title}</p>
                  <p className="mt-1 text-[15px] leading-snug text-muted">{point.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <figure>
        <div data-live-window className="shot relative overflow-hidden border border-line bg-night">
          <iframe
            ref={frame}
            src={asset("demo-asistente.html")}
            title="Ejemplo del asistente de Orbit: una conversación por voz, simulada"
            loading="lazy"
            className={`block h-[min(680px,82svh)] w-full transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`}
          />
          {ready ? null : (
            <p role="status" className="absolute inset-0 grid place-items-center font-mono text-[13px] text-frost-muted">
              <span className="animate-pulse">Cargando el asistente…</span>
            </p>
          )}
        </div>
        <figcaption className="mt-3 text-[14px] text-muted">Conversación de ejemplo, simulada: no usa micrófono, no llama a ningún modelo y no guarda nada.</figcaption>
        </figure>
      </div>
    </section>
  );
}
