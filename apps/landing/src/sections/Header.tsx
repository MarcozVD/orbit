import { useState } from "react";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { OrbMark } from "../icons.tsx";

const links = [
  { href: "#problema", label: "Cómo funciona" },
  { href: "#oficios", label: "Oficios" },
  { href: "#dentro", label: "La app" },
  { href: "#asistente", label: "Asistente" },
  { href: "#vistas", label: "Galería" },
  { href: "#notion", label: "Frente a Notion" },
  { href: "#planes", label: "Planes" },
];

/** A floating bar that reads on both worlds (night and paper). */
export function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex justify-center border-b border-night-line bg-night/85 backdrop-blur-xl">
      <div className="flex h-[76px] w-[92%] items-center justify-between gap-4 text-frost">
        <a href="#inicio" onClick={() => setOpen(false)} className="flex items-center gap-2 no-underline">
          <OrbMark size={34} />
          <span className="text-[22px] font-semibold tracking-tight">Orbit</span>
        </a>
        <nav aria-label="Principal" className="hidden items-center gap-4 text-[14px] text-frost-muted lg:flex">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="no-underline transition-colors hover:text-frost">
              {link.label}
            </a>
          ))}
        </nav>
        <button className="ml-auto lg:hidden" aria-label="Menú" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        {open && <nav aria-label="Secciones" className="absolute inset-x-0 top-full grid max-h-[calc(100svh-76px)] overflow-auto bg-night px-6 pb-4 lg:hidden">
          {links.map(link => <a className="border-t border-night-line py-3" key={link.href} href={link.href} onClick={() => setOpen(false)}>{link.label}</a>)}
        </nav>}
        <a href="#descarga" onClick={() => setOpen(false)} className="btn btn-light !min-h-9 !px-4 text-[14px]">
          <span className="hidden min-[420px]:inline">Conseguir la beta</span><span className="min-[420px]:hidden">Beta</span> <ArrowUpRight size={16} />
        </a>
      </div>
      <div className="reading-line" />
    </header>
  );
}
