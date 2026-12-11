import { plans } from "../data.ts";
import { CheckIcon } from "../icons.tsx";

export function Plans() {
  return (
    <section id="planes" aria-labelledby="plans-title" className="border-t border-line bg-surface py-20 lg:py-24">
      <div className="wrap">
        <p className="label">Planes</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
          <h2 id="plans-title" className="max-w-[34rem] text-[clamp(1.9rem,3.4vw,2.7rem)] font-semibold leading-tight tracking-[-0.03em]">
            Empieza gratis. Sube cuando lo necesites.
          </h2>
          <p className="max-w-[27rem] text-muted">
            Planes acumulativos: cada uno suma a lo del anterior. Precios de lanzamiento en USD; la
            beta abre al terminar la hackatón.
          </p>
        </div>

        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          {plans.map((plan) => (
            <article
              key={plan.name}
              aria-labelledby={`plan-${plan.name}`}
              className={`flex flex-col rounded-[16px] border p-6 ${
                plan.highlight ? "border-accent bg-canvas" : "border-line bg-canvas"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 id={`plan-${plan.name}`} className="text-[18px] font-semibold tracking-tight text-ink">
                  {plan.name}
                </h3>
                {plan.highlight ? (
                  <span className="rounded-[6px] bg-accent px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white">
                    Recomendado
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-sm text-muted">{plan.pitch}</p>
              <p className="mt-5 flex items-baseline gap-2">
                <span className="text-[34px] font-semibold tracking-[-0.03em] text-ink">{plan.price}</span>
                <span className="text-sm text-muted">{plan.cadence}</span>
              </p>
              <ul className="mt-5 flex flex-1 flex-col gap-2 text-[15px] text-ink">
                {plan.features.map((feature) => (
                  <li key={feature.text} className="flex gap-2">
                    <CheckIcon className="mt-0.5 size-4 shrink-0 text-accent" />
                    <span>
                      {feature.text}
                      {"soon" in feature && feature.soon ? (
                        <span className="ml-2 whitespace-nowrap rounded-[6px] border border-line bg-surface px-1.5 py-0.5 align-[1px] font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                          Próximamente
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
              <a
                href="#beta"
                className={`btn mt-6 ${plan.highlight ? "btn-primary" : "btn-ghost"}`}
                aria-label={`${plan.cta}: ${plan.name}`}
              >
                {plan.cta}
              </a>
            </article>
          ))}
        </div>

        <div id="beta" className="mt-8 rounded-[14px] border border-line bg-canvas p-5 text-[14px] leading-relaxed text-muted">
          <strong className="font-semibold text-ink">Equipos, en números claros:</strong> Pro cuesta
          10 USD por persona/mes; Equipos aplica un 30 % menos: 7 USD por persona/mes. Un equipo de 10
          personas paga 70 USD/mes. Lo marcado «Próximamente» se habilita con la beta de pago. Esta
          página no recoge datos ni cobra: la beta se abre después de la hackatón.
        </div>
      </div>
    </section>
  );
}

