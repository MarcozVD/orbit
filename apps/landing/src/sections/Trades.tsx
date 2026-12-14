import { useScrollSequence } from "../lib/choreography.ts";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { trades } from "../data.ts";
import { Sculpture } from "./Sculpture.tsx";

const results = [
  "Proceso López · Revisar el cálculo del término y reservar tiempo para responder.",
  "Cálculo · Preparar el borrador el miércoles y revisarlo el jueves antes de entregar.",
  "Ferretería Andina · Revisar las obligaciones del mes y pedir los documentos pendientes.",
  "Agenda · Reservar la próxima consulta y programar el recordatorio del control.",
];

export function Trades() {
  const [selected, select] = useState(0);
  const root = useScrollSequence(trades.length, select);
  const trade = trades[selected]!;
  return (
    <section ref={root} id="oficios" className="chapter midnight">
      <div className="wrap">
        <p className="index">02 / Perfiles de oficio</p>
        <div className="spread">
          <div>
            <h2>¿A qué <em>te dedicas?</em></h2>
            <p className="intro">Elige un perfil y mira cómo cambian tus espacios y las propuestas del asistente.</p>
            <div className="directory">
              {trades.map((item, i) => (
                <button key={item.name} aria-pressed={selected === i} onClick={() => select(i)}>
                  <small>0{i + 1}</small>{item.name}<ArrowUpRight />
                </button>
              ))}
            </div>
          </div>
          <div className="blueprint">
            <Sculpture shape={selected} />
            <div key={selected} className="example" aria-live="polite">
              <small>{trade.spaces.join(" / ")}</small>
              <p>{trade.line}</p>
              <blockquote>{trade.example}</blockquote>
              <p><strong>Propuesta de ejemplo</strong> · {results[selected]}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
