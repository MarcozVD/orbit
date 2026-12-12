import { faqs } from "../data.ts";

export function Faq() {
  return (
    <section id="preguntas" aria-labelledby="faq-titulo" className="paper border-t border-line bg-paper py-32 text-ink">
      <div className="wrap grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <div className="lg:sticky lg:top-28">
          <h2 id="faq-titulo" className="text-[clamp(36px,4.4vw,72px)] font-light leading-[1] tracking-[-0.04em]">
            Lo que suele preguntar la gente.
          </h2>
          <p className="mt-5 max-w-sm text-[18px] text-muted">La respuesta corta: tus datos son tuyos y la IA solo ayuda.</p>
        </div>
        <div className="border-t border-line">
          {faqs.map((item) => (
            <details key={item.q} className="group border-b border-line py-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[19px] font-medium [&::-webkit-details-marker]:hidden">
                {item.q}
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full border border-line font-mono text-[18px] text-muted transition-transform duration-300 group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-[62ch] text-[17px] leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
