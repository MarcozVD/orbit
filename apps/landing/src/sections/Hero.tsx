import { CheckIcon } from "../icons.tsx";
import { values } from "../data.ts";

export function Hero() {
  return (
    <section id="inicio" aria-labelledby="hero-title" className="bg-[linear-gradient(180deg,#e9efff_0%,#f4f5f8_62%)]">
      <div className="wrap py-16 lg:py-24">
        <div className="max-w-[52rem]">
          <p className="label">El organizador que se arma según tu oficio</p>
          <h1
            id="hero-title"
            className="mt-4 text-[clamp(2.6rem,6vw,4.4rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-ink"
          >
            Tu oficio, tu tablero,
            <br />
            <span className="text-accent">tu agente.</span>
          </h1>
          <p className="mt-6 max-w-[38rem] text-[18px] leading-relaxed text-muted">
            Orbit llega armado para tu profesión: calendario, tareas y vencimientos con las reglas
            de tu oficio. Le hablas y hace el trabajo; tú decides.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a className="btn btn-primary" href="#como-funciona">
              Ver cómo funciona
            </a>
            <a className="btn btn-ghost" href="#planes">
              Ver planes
            </a>
          </div>
          <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
            {["Local-first", "Voz y texto", "Windows, macOS y Linux"].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckIcon className="size-4 text-accent" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <figure className="mx-auto mt-12 max-w-[1060px] lg:mt-16">
          <div className="frame">
            <div className="frame-bar" aria-hidden="true">
              <span className="frame-dot" />
              <span className="frame-dot" />
              <span className="frame-dot" />
              <span className="ml-3 font-mono text-[11px] text-muted">Orbit · Abogado</span>
            </div>
            <img
              src="/capturas/abogado-tablero.png"
              alt="Orbit con el perfil de abogado: vencimientos de procesos, plan del día, agenda de audiencias y tablero de procesos."
              width={1280}
              height={800}
              className="block w-full"
            />
          </div>
          <figcaption className="mt-3 text-[13px] text-muted">
            Captura real de Orbit · perfil Abogado
          </figcaption>
        </figure>
      </div>

      <div className="wrap pb-14">
        <ul className="grid gap-px overflow-hidden rounded-[14px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {values.map((value) => (
            <li key={value.title} className="bg-surface p-5">
              <p className="text-[15px] font-semibold text-ink">{value.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{value.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
