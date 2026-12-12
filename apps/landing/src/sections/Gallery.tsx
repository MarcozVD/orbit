import { useLayoutEffect, useRef } from "react";
import { asset } from "../lib/base.ts";
import { gsap, MEDIA } from "../lib/motion.ts";

interface Shot {
  src: string;
  title: string;
  alt: string;
}

/** Real window captures at 100 % zoom (QA pass T64), in two rows that drift apart as you scroll. */
const ROWS: Shot[][] = [
  [
    { src: asset("/app/inicio-hablar.webp"), title: "Inicio, hablando con el asistente", alt: "Inicio de Orbit con el resumen de vencimientos y el asistente en modo voz, con el orbe grande." },
    { src: asset("/app/agentes-oscuro.webp"), title: "Tus agentes", alt: "Página Agentes: conversador, lector, sintetizador, clasificador y planificador, cada uno con su estado." },
    { src: asset("/app/configuracion-oscuro.webp"), title: "Tu tema, tu acento, tu horario de avisos", alt: "Configuración: tema, color de acento, tipografía, tamaño de la app, horas de silencio y nombre." },
  ],
  [
    { src: asset("/app/calendario-estudiante.webp"), title: "Calendario de una estudiante", alt: "Calendario del perfil Estudiante de ingeniería de sistemas con talleres, entregas y parciales." },
    { src: asset("/app/inicio-claro.webp"), title: "Inicio en modo claro", alt: "Inicio de Orbit en modo claro con la caja del asistente y la gráfica de hechos y vencimientos." },
    { src: asset("/app/inicio-oscuro.webp"), title: "Inicio en modo oscuro", alt: "Inicio de Orbit en modo oscuro." },
  ],
];

export function Gallery() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    const mm = gsap.matchMedia();
    mm.add(MEDIA.motion, () => {
      const scrub = { trigger: section, start: "top bottom", end: "bottom top", scrub: 0.6 };
      gsap.fromTo("[data-row='0']", { xPercent: 4 }, { xPercent: -22, ease: "none", scrollTrigger: scrub });
      gsap.fromTo("[data-row='1']", { xPercent: -24 }, { xPercent: 2, ease: "none", scrollTrigger: scrub });
      gsap.utils.toArray<HTMLElement>("[data-gallery-shot]", section).forEach((shot) => {
        gsap.from(shot, { rotate: shot.dataset.tilt === "l" ? -3 : 3, scale: 0.9, ease: "none", scrollTrigger: { trigger: shot, start: "top bottom", end: "center center", scrub: 0.6 } });
      });
    }, section);
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} aria-labelledby="vistas-titulo" className="paper relative overflow-hidden bg-paper pb-36 text-ink">
      <div className="wrap">
        <h2 id="vistas-titulo" className="max-w-3xl text-[clamp(32px,4vw,60px)] font-light leading-[1.02] tracking-[-0.035em]">
          Más vistas de la app, tal como se ve hoy.
        </h2>
        <p className="mt-4 max-w-xl text-[17px] text-muted">Capturas reales de la ventana de escritorio. Los datos son de ejemplo.</p>
      </div>
      <div className="mt-14 space-y-6 md:space-y-8">
        {ROWS.map((row, r) => (
          <ul key={r} data-row={r} className="flex w-max gap-6 px-6 md:gap-8 md:px-10 max-md:w-full max-md:flex-col">
            {row.map((shot, i) => (
              <li key={shot.src} data-gallery-shot data-tilt={(r + i) % 2 ? "r" : "l"} className="w-[min(86vw,640px)] shrink-0 max-md:w-full">
                <figure>
                  <img src={shot.src} width={1280} height={800} alt={shot.alt} loading="lazy" decoding="async" className="shot w-full border border-line" />
                  <figcaption className="mt-3 text-[15px] font-medium">{shot.title}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </section>
  );
}
