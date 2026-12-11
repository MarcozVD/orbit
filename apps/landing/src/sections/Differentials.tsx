import { differentials } from "../data.ts";
import { FlowIcon, LayoutIcon, LockIcon, MicIcon, PlugIcon } from "../icons.tsx";

const icons = { mic: MicIcon, flow: FlowIcon, layout: LayoutIcon, plug: PlugIcon, lock: LockIcon };

export function Differentials() {
  return (
    <section aria-labelledby="diff-title" className="border-t border-line py-20 lg:py-24">
      <div className="wrap">
        <p className="label">Qué lo hace distinto</p>
        <h2 id="diff-title" className="mt-3 max-w-[38rem] text-[clamp(1.9rem,3.4vw,2.7rem)] font-semibold leading-tight tracking-[-0.03em]">
          No es una hoja en blanco. Ni un chatbot.
        </h2>
        <div className="mt-10 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {differentials.map((item) => {
            const Icon = icons[item.icon];
            return (
              <article key={item.title} className="card flex flex-col gap-3 p-6">
                <span className="flex size-10 items-center justify-center rounded-[10px] bg-accent-soft text-accent-ink">
                  <Icon />
                </span>
                <h3 className="text-[17px] font-semibold tracking-tight text-ink">{item.title}</h3>
                <p className="text-[15px] leading-relaxed text-muted">{item.body}</p>
              </article>
            );
          })}
          <article className="flex flex-col justify-between gap-4 rounded-[14px] border border-accent bg-accent p-6 text-white">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white">Diferencial</p>
              <h3 className="mt-3 text-[20px] font-semibold leading-snug tracking-tight">
                Cuando calcula un plazo, te enseña la norma y los días.
              </h3>
            </div>
            <p className="text-[15px] leading-relaxed text-white">
              “3 días hábiles desde el 7 de diciembre (art. 318 CGP). Se excluyen el festivo y la
              vacancia.” Nada de fechas que aparecen sin explicación.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}

