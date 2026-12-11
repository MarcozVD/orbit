import { trades } from "../data.ts";

const soon = ["Desarrollador", "Docente", "Psicólogo", "Freelancer", "Personal", "Tu propio oficio"];

export function Trades() {
  return (
    <section id="oficios" aria-labelledby="trades-title" className="border-t border-line py-20 lg:py-24">
      <div className="wrap">
        <p className="label">Para cualquier oficio</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
          <h2 id="trades-title" className="max-w-[34rem] text-[clamp(1.9rem,3.4vw,2.7rem)] font-semibold leading-tight tracking-[-0.03em]">
            Una misma app, la forma de trabajar de cada uno.
          </h2>
          <p className="max-w-[26rem] text-muted">
            Cambia de perfil sin reiniciar: espacios, palabras y reglas se adaptan a lo que haces.
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_0.85fr] lg:items-start">
          <ul className="grid gap-3 sm:grid-cols-2">
            {trades.map((trade) => (
              <li key={trade.name} className="card p-5">
                <h3 className="text-[17px] font-semibold tracking-tight text-ink">{trade.name}</h3>
                <p className="mt-1 text-[15px] leading-relaxed text-muted">{trade.line}</p>
              </li>
            ))}
          </ul>

          <figure className="m-0">
            <div className="frame">
              <div className="frame-bar" aria-hidden="true">
                <span className="frame-dot" />
                <span className="frame-dot" />
                <span className="frame-dot" />
                <span className="ml-3 font-mono text-[11px] text-muted">Orbit · Estudiante</span>
              </div>
              <img
                src="/capturas/estudiante-detalle.png"
                alt="Orbit con el perfil de estudiante: materias, entregas y bloques de estudio en el tablero."
                width={680}
                height={800}
                loading="lazy"
                className="block w-full"
              />
            </div>
            <figcaption className="mt-3 text-[13px] text-muted">Captura real de Orbit · perfil Estudiante</figcaption>
          </figure>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm text-muted">Próximamente:</span>
          {soon.map((name) => (
            <span key={name} className="rounded-[6px] border border-line bg-surface px-3 py-1 text-[13px] text-muted">
              {name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

