import { OrbMark } from "../icons.tsx";

export function Footer() {
  return (
    <footer className="border-t border-line py-12">
      <div className="wrap grid gap-8 md:grid-cols-[1.2fr_0.8fr_0.8fr]">
        <div>
          <a href="#inicio" className="flex items-center gap-2.5 text-ink no-underline">
            <OrbMark size={24} />
            <span className="text-[16px] font-semibold tracking-tight">Orbit</span>
          </a>
          <p className="mt-3 max-w-[24rem] text-sm leading-relaxed text-muted">
            Tu oficio, tu tablero, tu agente. Un organizador de escritorio que llega armado.
          </p>
        </div>
        <nav aria-label="Secciones">
          <p className="label">La página</p>
          <ul className="mt-3 space-y-1.5 text-sm text-muted">
            {[
              ["#como-funciona", "Cómo funciona"],
              ["#oficios", "Oficios"],
              ["#planes", "Planes"],
              ["#preguntas", "Preguntas"],
            ].map(([href, label]) => (
              <li key={href}>
                <a href={href} className="no-underline hover:text-ink">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="label">Créditos</p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Capturas reales de la app, sin montajes. Tipografía Geist (SIL OFL). Hecho durante la
            hackatón del 10–12 de diciembre de 2026 por un equipo de agentes.
          </p>
        </div>
      </div>
      <div className="wrap mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-[13px] text-muted">
        <p>© 2026 Orbit. Producto en beta.</p>
        <p>Sin cuentas, sin formularios, sin datos recogidos en esta página.</p>
      </div>
    </footer>
  );
}
