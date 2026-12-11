import { OrbMark } from "../icons.tsx";

const links = [
  { href: "#como-funciona", label: "Cómo funciona" },
  { href: "#oficios", label: "Oficios" },
  { href: "#planes", label: "Planes" },
  { href: "#preguntas", label: "Preguntas" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur-none">
      <div className="wrap flex h-16 items-center justify-between gap-4">
        <a href="#inicio" className="flex items-center gap-2.5 text-ink no-underline">
          <OrbMark size={26} />
          <span className="text-[17px] font-semibold tracking-tight">Orbit</span>
        </a>
        <nav aria-label="Principal" className="hidden items-center gap-7 text-[15px] text-muted md:flex">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="no-underline hover:text-ink">
              {link.label}
            </a>
          ))}
        </nav>
        <a href="#planes" className="btn btn-ghost">
          Ver planes
        </a>
      </div>
    </header>
  );
}
