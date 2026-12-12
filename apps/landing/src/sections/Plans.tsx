import { useLayoutEffect, useRef } from "react";
import { plans } from "../data.ts";
import { CheckIcon } from "../icons.tsx";
import { gsap, MEDIA } from "../lib/motion.ts";

/** Plans Gratis / Pro / Equipos (D49). What does not exist yet says "Próximamente"; nothing is charged here. */
export function Plans() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    const mm = gsap.matchMedia();
    mm.add(`${MEDIA.motion} and ${MEDIA.wide}`, () => {
      // The three plans deal out from the middle one, like cards on a table.
      gsap.from("[data-plan]", {
        x: (i: number) => (i - 1) * -260,
        rotate: (i: number) => (i - 1) * -4,
        opacity: (i: number) => (i === 1 ? 1 : 0),
        ease: "none",
        scrollTrigger: { trigger: "[data-plans]", start: "top 90%", end: "top 45%", scrub: 0.6 },
      });
    });
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} id="planes" aria-labelledby="planes-titulo" className="paper border-t border-line bg-paper py-32 text-ink">
      <div className="wrap">
        <div className="grid gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-end">
          <h2 id="planes-titulo" className="text-[clamp(40px,5.6vw,92px)] font-light leading-[0.98] tracking-[-0.04em]">
            Empieza gratis. Sube cuando lo necesites.
          </h2>
          <p className="max-w-md text-[18px] text-muted md:justify-self-end">
            Cada plan suma a lo del anterior. Precios de lanzamiento en USD. Esta página no recoge datos ni cobra: la beta abre al terminar la hackatón.
          </p>
        </div>

        <div data-plans className="mt-16 grid gap-4 lg:grid-cols-3">
          {plans.map((plan) => (
            <article
              key={plan.name}
              data-plan
              aria-labelledby={`plan-${plan.name}`}
              className={`flex flex-col rounded-[var(--radius-frame)] border p-8 ${plan.highlight ? "border-ink bg-ink text-white" : "border-line bg-surface"}`}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 id={`plan-${plan.name}`} className="text-[22px] font-semibold tracking-tight">
                  {plan.name}
                </h3>
                {plan.highlight ? <span className="rounded-full bg-accent px-3 py-1 text-[13px] font-medium text-white">Recomendado</span> : null}
              </div>
              <p className={`mt-2 text-[15px] ${plan.highlight ? "text-white/75" : "text-muted"}`}>{plan.pitch}</p>
              <p className="mt-8 flex items-baseline gap-2">
                <span className="text-[56px] font-light leading-none tracking-[-0.04em]">{plan.price}</span>
                <span className={`text-[15px] ${plan.highlight ? "text-white/75" : "text-muted"}`}>{plan.cadence}</span>
              </p>
              <ul className="mt-8 flex flex-1 flex-col gap-3 text-[15px]">
                {plan.features.map((feature) => (
                  <li key={feature.text} className="flex gap-2.5">
                    <CheckIcon className={`mt-0.5 size-4 shrink-0 ${plan.highlight ? "text-accent-bright" : "text-accent"}`} />
                    <span>
                      {feature.text}
                      {"soon" in feature && feature.soon ? (
                        <span className={`ml-2 whitespace-nowrap rounded-full px-2 py-0.5 align-[1px] text-[12px] font-medium ${plan.highlight ? "bg-white/12 text-white/85" : "bg-accent-soft text-accent-ink"}`}>
                          Próximamente
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
              <a href="#descarga" className={`btn mt-8 ${plan.highlight ? "btn-accent" : "btn-ghost"}`} aria-label={`${plan.cta}: ${plan.name}`}>
                {plan.cta}
              </a>
            </article>
          ))}
        </div>

        <p className="mt-8 max-w-3xl text-[15px] leading-relaxed text-muted">
          <strong className="font-semibold text-ink">Equipos, en números claros:</strong> Pro cuesta 10 USD por persona al mes; Equipos aplica un 30 % menos, 7 USD por persona. Un equipo de 10 personas paga 70 USD al mes. Lo marcado «Próximamente» se habilita con la beta de pago.
        </p>
      </div>
    </section>
  );
}
