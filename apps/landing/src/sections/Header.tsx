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
    <header className="fixed inset-x-0 top-4 z-40 flex justify-center px-4">
      <div className="flex h-12 w-full max-w-[1100px] items-center justify-between gap-4 rounded-full border border-night-line bg-night/75 pl-4 pr-1.5 text-frost backdrop-blur-md">
        <a href="#inicio" className="flex items-center gap-2 no-underline">
          <OrbMark size={22} />
          <span className="text-[16px] font-semibold tracking-tight">Orbit</span>
        </a>
        <nav aria-label="Principal" className="hidden items-center gap-6 text-[14px] text-frost-muted lg:flex">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="no-underline transition-colors hover:text-frost">
              {link.label}
            </a>
          ))}
        </nav>
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="btn btn-light !min-h-9 !px-4 text-[14px]">
          Conseguir la beta
        </a>
      </div>
    </header>
  );
}
