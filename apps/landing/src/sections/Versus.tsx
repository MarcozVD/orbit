import { useLayoutEffect, useRef } from "react";
import { versusNotion } from "../data.ts";
import { gsap, MEDIA } from "../lib/motion.ts";

/**
 * Orbit next to Notion. Each row is drawn from both sides at once: Notion's answer slides in from
 * the left, Orbit's from the right, and they meet on the topic.
 */
export function Versus() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    const mm = gsap.matchMedia();
    mm.add(`${MEDIA.motion} and ${MEDIA.wide}`, () => {
      gsap.utils.toArray<HTMLElement>("[data-row]", section).forEach((row) => {
        const opts = { trigger: row, start: "top 92%", end: "top 60%", scrub: 0.6 };
        gsap.from(row.querySelector("[data-left]"), { x: -120, opacity: 0, ease: "none", scrollTrigger: opts });
        gsap.from(row.querySelector("[data-right]"), { x: 120, opacity: 0, ease: "none", scrollTrigger: opts });
      });
    });
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} id="notion" aria-labelledby="notion-titulo" className="paper bg-paper py-32 text-ink">
      <div className="wrap">
        <div className="grid gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-end">
          <h2 id="notion-titulo" className="text-[clamp(40px,5.6vw,92px)] font-light leading-[0.98] tracking-[-0.04em]">
            Notion es una página en blanco. Orbit ya sabe a qué te dedicas.
          </h2>
          <p className="max-w-md text-[18px] text-muted md:justify-self-end">
            Notion es excelente para documentos y wikis. Orbit es para quien vive de plazos y no quiere armar el sistema antes de empezar.
          </p>
        </div>

        <div className="mt-16 overflow-hidden rounded-[var(--radius-frame)] border border-line bg-surface">
          <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,5fr)_minmax(0,5fr)] border-b border-line px-8 py-4 text-[14px] font-medium text-muted md:grid">
            <span />
            <span>Notion</span>
            <span className="text-accent">Orbit</span>
          </div>
          <dl>
            {versusNotion.map((row) => (
              <div key={row.topic} data-row className="grid gap-3 border-b border-line px-6 py-6 last:border-b-0 md:grid-cols-[minmax(0,2fr)_minmax(0,5fr)_minmax(0,5fr)] md:gap-8 md:px-8 md:py-7">
                <dt className="text-[15px] font-semibold">{row.topic}</dt>
                <dd data-left className="m-0 text-[17px] text-muted">
                  <span className="mr-2 text-[13px] font-medium text-muted md:hidden">Notion:</span>
                  {row.notion}
                </dd>
                <dd data-right className="m-0 text-[17px] text-ink">
                  <span className="mr-2 text-[13px] font-medium text-accent md:hidden">Orbit:</span>
                  {row.orbit}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
