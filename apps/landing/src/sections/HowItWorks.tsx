import { steps } from "../data.ts";

export function HowItWorks() {
  return (
    <section id="como-funciona" aria-labelledby="how-title" className="border-t border-line py-20 lg:py-24">
      <div className="wrap">
        <p className="label">Cómo funciona</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
          <h2 id="how-title" className="max-w-[34rem] text-[clamp(1.9rem,3.4vw,2.7rem)] font-semibold leading-tight tracking-[-0.03em]">
            Tres pasos y la app ya es tuya.
          </h2>
          <p className="max-w-[26rem] text-muted">
            Sin plantillas en blanco ni configurar carpetas: el perfil trae lo de tu oficio y el
            asistente lo pone en marcha contigo.
          </p>
        </div>

        <ol className="mt-10 grid gap-3 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="card flex flex-col p-5">
              <span className="flex size-8 items-center justify-center rounded-full bg-accent-soft font-mono text-[13px] font-semibold text-accent-ink">
                {index + 1}
              </span>
              <h3 className="mt-4 text-[17px] font-semibold tracking-tight text-ink">{step.title}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-muted">{step.body}</p>
            </li>
          ))}
        </ol>

        <figure className="mx-auto mt-10 max-w-[760px]">
          <div className="frame">
            <div className="frame-bar" aria-hidden="true">
              <span className="frame-dot" />
              <span className="frame-dot" />
              <span className="frame-dot" />
              <span className="ml-3 font-mono text-[11px] text-muted">Orbit · dictado</span>
            </div>
            <img
              src="/capturas/voz-detalle.png"
              alt="Orbit tras dictar «crea una entrega de Cálculo para el viernes»: el asistente buscó el espacio, creó la actuación y resume el resultado."
              width={600}
              height={330}
              loading="lazy"
              className="block w-full"
            />
          </div>
          <figcaption className="mt-3 text-[13px] text-muted">
            Captura real: lo dictas y el asistente lo crea, paso a paso a la vista.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
