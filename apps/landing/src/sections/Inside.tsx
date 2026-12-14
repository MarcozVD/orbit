import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { agents } from "../data.ts";
import { asset } from "../lib/base.ts";
import { gsap, MEDIA, prefersReducedMotion } from "../lib/motion.ts";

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


export function Inside() {
  const root = useRef<HTMLElement>(null);
  const [view, setView] = useState<PlanView>("free");
  const current = VIEWS.find((v) => v.id === view) ?? VIEWS[0]!;

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    const mm = gsap.matchMedia();
    mm.add(MEDIA.motion, () => {
      gsap.from("[data-window]", {
        rotateY: -9, scale: .95, transformPerspective: 1400,
        scrollTrigger: { trigger: section, start: "top bottom", end: "top 25%", scrub: .5 },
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
    }, section);
    return () => mm.revert();
  }, []);

  // Swap the capture with a short cross-fade.
  const shot = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    if (shot.current && !prefersReducedMotion()) gsap.fromTo(shot.current, { opacity: 0.35, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.5, ease: "expo.out" });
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
    <section ref={root} id="dentro" aria-labelledby="dentro-titulo" className="paper chapter">
      <div className="wrap">
        <p className="index">03 / La aplicación</p>
        <div className="spread">
        <div>
          <h2 id="dentro-titulo">Orbit <em>por dentro.</em></h2>
          <p className="intro">Explora qué incluye cada plan con capturas de la aplicación.</p>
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
                className={`min-h-10 cursor-pointer rounded-full px-3 sm:px-5 text-[15px] font-medium transition-colors ${v.id === view ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[15px] text-muted" aria-live="polite">
            {current.note}
            {current.id === "team" ? <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-[13px] font-medium text-accent-ink">Vista previa · próximamente</span> : null}
          </p>
          <div className="mt-5">
            {current.cards.map(card => (
              <div key={card.title} className="border-t border-line py-3">
                <h3 className="font-semibold">{card.title} {card.soon && <small>Próximamente</small>}</h3>
                <p className="text-[15px] text-muted">{card.body}</p>
              </div>
            ))}
          </div>
        </div>
        <figure id="plan-panel" role="tabpanel" aria-labelledby={`plan-tab-${view}`}>
          <div data-window className="shot overflow-hidden border border-line bg-surface">
            <img ref={shot} key={view} {...current.shot} loading="lazy" className="w-full" />
          </div>
          <figcaption className="legend">Orbit / {current.label}<a href="#vistas">Explorar galería ↘</a></figcaption>
        </figure>
        </div>
        <div id="como-funciona" className="mt-12 border-t border-line pt-8">
          <div className="grid gap-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-end">
            <h3 className="text-[clamp(32px,4vw,60px)] font-light leading-[1.02] tracking-[-0.035em]">Una petición, cinco agentes.</h3>
            <p className="max-w-xl text-[18px] text-muted md:justify-self-end">
              Pegas un auto, un correo o el programa de una materia. Cada agente hace una parte y le deja un resumen al siguiente. Al final te propone qué crear, y <strong className="font-semibold text-ink">nada se guarda sin tu sí</strong>.
            </p>
          </div>
          <ol data-agents className="relative mt-7 grid gap-4 md:grid-cols-5">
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

        </div>
      </div>
    </section>
  );
}
