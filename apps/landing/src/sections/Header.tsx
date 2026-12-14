import { ArrowUpRight } from "lucide-react";
import { REPO_URL } from "../lib/base.ts";
import { OrbMark } from "../icons.tsx";

const links = [
  { href: "#problema", label: "Por qué" },
  { href: "#oficios", label: "Oficios" },
  { href: "#dentro", label: "La app" },
  { href: "#asistente", label: "Asistente" },
  { href: "#notion", label: "Frente a Notion" },
  { href: "#planes", label: "Planes" },
];

/** A floating bar that reads on both worlds (night and paper). */
export function Header() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex justify-center border-b border-night-line bg-night/85 backdrop-blur-xl">
      <div className="flex h-[76px] w-[88%] items-center justify-between gap-4 text-frost">
        <a href="#inicio" className="flex items-center gap-2 no-underline">
          <OrbMark size={34} />
          <span className="text-[22px] font-semibold tracking-tight">Orbit</span>
        </a>
        <nav aria-label="Principal" className="hidden items-center gap-6 text-[14px] text-frost-muted lg:flex">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="no-underline transition-colors hover:text-frost">
              {link.label}
            </a>
          ))}
        </nav>
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="btn btn-light !min-h-9 !px-4 text-[14px]">
          <span className="hidden min-[360px]:inline">Conseguir la beta</span><span className="min-[360px]:hidden">Beta</span> <ArrowUpRight size={16} />
        </a>
      </div>
    </header>
  );
}
