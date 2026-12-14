import { gsap, prefersReducedMotion } from "../lib/motion.ts";
import { useScrollSequence } from "../lib/choreography.ts";
import { useLayoutEffect, useRef, useState } from "react";
import { Maximize2, X, ArrowLeft, ArrowRight } from "lucide-react";
import { asset } from "../lib/base.ts";
interface Shot {
  src: string;
  title: string;
  alt: string;
}

const shots: Shot[] = [
    { src: asset("/app/inicio-hablar.webp"), title: "Inicio, hablando con el asistente", alt: "Inicio de Orbit con el resumen de vencimientos y el asistente en modo voz, con el orbe grande." },
    { src: asset("/app/agentes-oscuro.webp"), title: "Tus agentes", alt: "Página Agentes: conversador, lector, sintetizador, clasificador y planificador, cada uno con su estado." },
    { src: asset("/app/configuracion-oscuro.webp"), title: "Tu tema, tu acento, tu horario de avisos", alt: "Configuración: tema, color de acento, tipografía, tamaño de la app, horas de silencio y nombre." },
    { src: asset("/app/calendario-estudiante.webp"), title: "Calendario de una estudiante", alt: "Calendario del perfil Estudiante de ingeniería de sistemas con talleres, entregas y parciales." },
    { src: asset("/app/inicio-claro.webp"), title: "Inicio en modo claro", alt: "Inicio de Orbit en modo claro con la caja del asistente y la gráfica de hechos y vencimientos." },
    { src: asset("/app/inicio-oscuro.webp"), title: "Inicio en modo oscuro", alt: "Inicio de Orbit en modo oscuro." },
];
const labels = ["Asistente de voz", "Agentes", "Personalización", "Calendario", "Inicio claro", "Inicio oscuro"];

export function Gallery() {
  const [active, select] = useState(0);
  const root = useScrollSequence(shots.length, select);
  const photo = useRef<HTMLImageElement>(null);
  const previous = useRef(active);
  useLayoutEffect(() => {
    const direction = Math.sign(active - previous.current);
    previous.current = active;
    if (!direction || prefersReducedMotion()) return;
    const tween = gsap.from(photo.current, {
      xPercent: direction * 38, rotationY: direction * -40, transformPerspective: 1200,
      scale: .78, opacity: .35, duration: .9, ease: "power3.out",
    });
    return () => { tween.revert(); };
  }, [active]);
  const shot = shots[active]!;
  const dialog = useRef<HTMLDialogElement>(null);
  const advance = (step: number) => select(i => (i + shots.length + step) % shots.length);
  const arrows = (
    <div className="flex items-center gap-5">
      <button aria-label="Vista anterior" onClick={() => advance(-1)}><ArrowLeft /></button>
      <span aria-live="polite">0{active + 1} / 0{shots.length}</span>
      <button aria-label="Vista siguiente" onClick={() => advance(1)}><ArrowRight /></button>
    </div>
  );
  return (
    <section ref={root} id="vistas" className="chapter midnight">
      <div className="wrap">
        <p className="index">05 / Galería de escritorio</p>
        <div className="spread">
          <div>
            <h2>Seis vistas <em>de Orbit.</em></h2>
            <div className="directory">
              {labels.map((name, i) => (
                <button key={name} aria-pressed={active === i} onClick={() => select(i)}>
                  <small>0{i + 1}</small>{name}
                  <img src={shots[i]!.src} loading="lazy" alt="" width="60" height="38" />
                </button>
              ))}
            </div>
          </div>
          <figure>
            <button className="relative block w-full" aria-label="Ampliar captura" onClick={() => dialog.current?.showModal()}>
              <img ref={photo} key={active} src={shot.src} alt={shot.alt} loading="lazy" width={1280} height={800} className="shot w-full" />
              <Maximize2 className="absolute right-3 top-3 size-10 rounded-full bg-night/80 p-3 text-white" />
            </button>
            <figcaption className="legend">{shot.title}{arrows}</figcaption>
          </figure>
        </div>
        <dialog ref={dialog} aria-label="Captura ampliada" onKeyDown={e => {
          if (e.key === "ArrowRight") advance(1);
          if (e.key === "ArrowLeft") advance(-1);
        }}>
          <img src={shot.src} alt={shot.alt} loading="lazy" />
          <div className="legend">{arrows}<button aria-label="Cerrar" onClick={() => dialog.current?.close()}><X /></button></div>
        </dialog>
      </div>
    </section>
  );
}
