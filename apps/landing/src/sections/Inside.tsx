import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { agents, steps } from "../data.ts";
import { asset } from "../lib/base.ts";
import { gsap, MEDIA } from "../lib/motion.ts";

type PlanView = "free" | "pro" | "team";

interface View {
  id: PlanView;
  label: string;
  shot: { src: string; width: number; height: number; alt: string };
  note: string;
  cards: { title: string; body: ReactNode; soon?: boolean }[];
}

/** What the app looks like on each plan. Real window captures; Equipos is marked as coming soon. */
const VIEWS: View[] = [
  {
    id: "free",
    label: "Gratis",
    shot: { src: asset("/app/inicio-claro.webp"), width: 1280, height: 800, alt: "Inicio de Orbit en el perfil Abogado: saludo, caja del asistente, vencimientos de hoy y de la semana, y la gráfica de hechos y vencimientos." },
    note: "Todo local, con 2 perfiles de oficio y tu propio modelo de IA.",
    cards: [
      { title: "2 perfiles de oficio", body: "Por ejemplo, Abogado y Estudiante. Cambias entre ellos desde el menú." },
      { title: "Encontré 3 fechas en el auto", body: "¿Las agrego? Preparar la contestación, reunir las pruebas y la audiencia inicial." },
    ],
  },
  {
    id: "pro",
    label: "Pro",
    shot: { src: asset("/app/hoy-oscuro.webp"), width: 1280, height: 800, alt: "Vista Hoy de Orbit en modo oscuro: lo que vence esta semana, lo que vence pronto con el botón Ver cálculo y el asistente al lado, que acaba de crear un ítem y reservar un bloque." },
    note: "Perfiles ilimitados, avisos avanzados y flujos guardados.",
    cards: [
      { title: "Ver cálculo", body: "Cada vencimiento dice qué días contó, cuáles excluyó (festivos, vacancia) y con qué norma." },
      { title: "El asistente actúa", body: "Creó el ítem, reservó un bloque de 8:00 a 10:00 y dejó el aviso listo." },
    ],
  },
  {
    id: "team",
    label: "Equipos",
    shot: { src: asset("/app/calendario-oscuro.webp"), width: 1280, height: 800, alt: "Calendario de Orbit en modo oscuro: el mes con los días que tienen vencimientos, la agenda del día y lo que vence pronto." },
    note: "Pro para cada persona, con espacios compartidos y roles.",
    cards: [
      { title: "Un calendario para el despacho", body: "Audiencias y vencimientos de todos en el mismo mes.", soon: true },
      { title: "Roles: dueño, editor y lector", body: "Y un registro de qué cambió y quién.", soon: true },
    ],
  },
];

/**
 * The app inside the page (Keel reference): a real window capture with cards floating over it,
 * switchable by plan. Below, how it works inside: the five agents that pass the work along.
 */
export function Inside() {
  const root = useRef<HTMLElement>(null);
  const [view, setView] = useState<PlanView>("free");
  const current = VIEWS.find((v) => v.id === view) ?? VIEWS[0]!;

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    const mm = gsap.matchMedia();
    mm.add(MEDIA.motion, () => {
      // The window rises and straightens as it arrives; the cards come in from opposite sides.
      gsap.from("[data-window]", {
        rotateX: 14,
        y: 120,
        scale: 0.92,
        transformPerspective: 1400,
        ease: "none",
        scrollTrigger: { trigger: "[data-window]", start: "top bottom", end: "top 25%", scrub: 0.6 },
      });
      gsap.utils.toArray<HTMLElement>("[data-card]", section).forEach((card, i) => {
        gsap.from(card, {
          x: (i % 2 ? 1 : -1) * 160,
          opacity: 0,
          ease: "none",
          scrollTrigger: { trigger: card, start: "top 95%", end: "top 55%", scrub: 0.6 },
        });
        // Parallax: the cards float at a different speed than the window.
        gsap.to(card, { y: i % 2 ? -60 : -110, ease: "none", scrollTrigger: { trigger: "[data-window]", start: "top center", end: "bottom top", scrub: true } });
      });
      gsap.from("[data-agent]", {
        y: 40,
        opacity: 0,
        stagger: 0.08,
        ease: "power3.out",
        duration: 0.8,
        scrollTrigger: { trigger: "[data-agents]", start: "top 75%" },
      });
      gsap.from("[data-agent-line]", { scaleX: 0, transformOrigin: "left center", ease: "none", scrollTrigger: { trigger: "[data-agents]", start: "top 75%", end: "bottom 60%", scrub: 0.5 } });
    });
    return () => mm.revert();
  }, []);

  // Swap the capture with a short cross-fade.
  const shot = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    if (shot.current) gsap.fromTo(shot.current, { opacity: 0.35, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.5, ease: "expo.out" });
  }, [view]);

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = VIEWS.findIndex((v) => v.id === view);
    const next = e.key === "ArrowRight" ? (i + 1) % VIEWS.length : e.key === "ArrowLeft" ? (i + VIEWS.length - 1) % VIEWS.length : -1;
    if (next < 0) return;
    e.preventDefault();
    setView(VIEWS[next]!.id);
    document.getElementById(`plan-tab-${VIEWS[next]!.id}`)?.focus();
  };

  return (
    <section ref={root} id="dentro" aria-labelledby="dentro-titulo" className="paper relative overflow-hidden bg-paper pb-32 pt-10 text-ink">
      <div className="wrap">
        <div className="mx-auto max-w-4xl text-center">
          <h2 id="dentro-titulo" className="text-[clamp(40px,6vw,96px)] font-light leading-[0.98] tracking-[-0.04em]">
            Todo tu oficio, en una ventana <em className="font-normal not-italic text-accent">tranquila</em>.
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-[19px] text-muted">
            Capturas reales de la app. Elige un plan y mira qué cambia.
          </p>
          <div role="tablist" aria-label="Ver la app según el plan" className="mx-auto mt-8 inline-flex rounded-full border border-line bg-surface p-1">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                id={`plan-tab-${v.id}`}
                role="tab"
                type="button"
                aria-selected={v.id === view}
                aria-controls="plan-panel"
                tabIndex={v.id === view ? 0 : -1}
                onKeyDown={onTabKey}
                onClick={() => setView(v.id)}
                className={`min-h-10 cursor-pointer rounded-full px-5 text-[15px] font-medium transition-colors ${v.id === view ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[15px] text-muted" aria-live="polite">
            {current.note}
            {current.id === "team" ? <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-[13px] font-medium text-accent-ink">Vista previa · próximamente</span> : null}
          </p>
        </div>

        <div id="plan-panel" role="tabpanel" aria-labelledby={`plan-tab-${view}`} className="relative mx-auto mt-14 max-w-[1180px]">
          <div data-window className="shot overflow-hidden border border-line bg-surface">
            <img
              ref={shot}
              key={current.shot.src}
              src={current.shot.src}
              width={current.shot.width}
              height={current.shot.height}
              alt={current.shot.alt}
              loading="eager"
              decoding="async"
              className="w-full"
            />
          </div>
          {current.cards.map((card, i) => (
            <div
              key={`${view}-${card.title}`}
              data-card
              className={`float-card mt-4 max-w-[330px] p-4 md:absolute md:mt-0 ${i === 0 ? "md:-left-10 md:top-[18%]" : "md:-right-10 md:bottom-[14%]"}`}
            >
              <p className="flex items-center gap-2 text-[15px] font-semibold leading-snug">
                {card.title}
                {card.soon ? <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[12px] font-medium text-accent-ink">Próximamente</span> : null}
              </p>
              <p className="mt-1 text-[14px] leading-snug text-muted">{card.body}</p>
            </div>
          ))}
        </div>

        <div id="como-funciona" className="mx-auto mt-36 max-w-[1180px]">
          <div className="grid gap-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-end">
            <h3 className="text-[clamp(32px,4vw,60px)] font-light leading-[1.02] tracking-[-0.035em]">Por dentro, cinco agentes se pasan el trabajo.</h3>
            <p className="max-w-xl text-[18px] text-muted md:justify-self-end">
              Pegas un auto, un correo o el programa de una materia. Cada agente hace una parte y le deja un resumen al siguiente. Al final te propone qué crear, y <strong className="font-semibold text-ink">nada se guarda sin tu sí</strong>.
            </p>
          </div>
          <ol data-agents className="relative mt-14 grid gap-4 md:grid-cols-5">
            <span data-agent-line aria-hidden="true" className="absolute left-0 right-0 top-[27px] hidden h-px bg-ink/20 md:block" />
            {agents.map((agent, i) => (
              <li key={agent.name} data-agent className="relative">
                <span className="relative z-10 grid size-14 place-items-center rounded-full border border-line bg-surface font-mono text-[18px] text-accent">
                  {["@", "#", "%", "+", "0"][i]}
                </span>
                <p className="mt-4 text-[17px] font-semibold">{agent.name}</p>
                <p className="mt-1 text-[15px] leading-snug text-muted">{agent.role}</p>
              </li>
            ))}
          </ol>
          <ol className="mt-20 grid gap-8 border-t border-line pt-10 md:grid-cols-3">
            {steps.map((step) => (
              <li key={step.title}>
                <p className="text-[19px] font-semibold tracking-tight">{step.title}</p>
                <p className="mt-2 text-[16px] text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
