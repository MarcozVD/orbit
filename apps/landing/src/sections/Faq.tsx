import { faqs } from "../data.ts";

export function Faq() {
  return (
    <section id="preguntas" aria-labelledby="faq-title" className="border-t border-line py-20 lg:py-24">
      <div className="wrap grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
        <div>
          <p className="label">Preguntas frecuentes</p>
          <h2 id="faq-title" className="mt-3 text-[clamp(1.9rem,3.4vw,2.7rem)] font-semibold leading-tight tracking-[-0.03em]">
            Lo que suele preguntar la gente.
          </h2>
          <p className="mt-3 max-w-[24rem] text-muted">
            Si falta algo, la respuesta corta es: tus datos son tuyos y la IA solo ayuda.
          </p>
        </div>
        <div className="divide-y divide-line rounded-[14px] border border-line bg-surface">
          {faqs.map((item) => (
            <details key={item.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                {item.q}
                <span aria-hidden="true" className="font-mono text-muted transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
