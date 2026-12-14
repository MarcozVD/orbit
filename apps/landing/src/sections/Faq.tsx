import { faqs } from "../data.ts";

export function Faq() {
  return (
    <section id="preguntas" aria-labelledby="faq-titulo" className="paper chapter">
      <div className="wrap grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <div className="lg:sticky lg:top-28">
          <p className="index">08 / Ayuda</p>
          <h2 id="faq-titulo" className="text-[clamp(36px,4.4vw,72px)] font-light leading-[1] tracking-[-0.04em]">
            Preguntas <em>frecuentes.</em>
          </h2>
          <p className="mt-5 max-w-sm text-[18px] text-muted">Consulta cómo se guardan tus datos, qué puedes hacer sin IA y cómo revisar los cálculos.</p>
          <a href="#descarga" className="jump">Instalar Orbit ↘</a>
        </div>
        <div className="border-t border-line">
          {faqs.map((item, i) => (
            <details open={i === 0} key={item.q} className="group border-b border-line py-4">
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
