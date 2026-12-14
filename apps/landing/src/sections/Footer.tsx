import { ArrowUp, ArrowUpRight } from "lucide-react";
import { REPO_URL } from "../lib/base.ts";
import { Sculpture } from "./Sculpture.tsx";

export function Footer() {
  return (
    <footer id="descarga" className="chapter midnight">
      <div className="wrap">
        <p className="index">09 / Descarga</p>
        <div className="spread">
          <div>
            <h2>Orbit para <em>Windows.</em></h2>
            <p className="intro">Windows 10 y 11 de 64 bits. Descarga el instalador de la beta en GitHub, abre Orbit y elige tu primer perfil. Puedes empezar sin cuenta.</p>
            <a href={REPO_URL + "/releases"} className="btn btn-light mt-6">Ver instaladores <ArrowUpRight size={18} /></a>
          </div>
          <Sculpture shape={4} />
        </div>
        <nav className="legend" aria-label="Pie de página">
          <a href={REPO_URL}>Código en GitHub ↗</a>
          <a href="#vistas">Galería</a>
          <a href="#preguntas">Preguntas</a>
          <a href="#inicio" className="flex gap-2">Volver arriba <ArrowUp size={15} /></a>
        </nav>
        <p className="text-sm text-frost-muted">Orbit · Hackatón 2026 · Capturas con datos de ejemplo · Geist (SIL OFL)</p>
      </div>
    </footer>
  );
}
