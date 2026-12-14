import { ArrowDownRight } from "lucide-react";
import { steps } from "../data.ts";

const video = new URL("../../../../docs/assets/orbit-teaser.mp4", import.meta.url).href;
const poster = new URL("../../../../docs/assets/orbit-teaser.jpg", import.meta.url).href;

export function Problem() {
  return (
    <section id="problema" className="chapter midnight">
      <div className="wrap">
        <p className="index">01 / Cómo funciona</p>
        <div className="spread">
          <div>
            <h2>Del mensaje <br />a tu <em>agenda.</em></h2>
            <p className="intro">Un plazo en el correo, otro en el chat y la agenda en papel. Orbit reúne las fechas y te propone cuándo trabajar en cada una.</p>
            <a className="jump" href="#asistente">Probar la demo <ArrowDownRight /></a>
          </div>
          <figure>
            <video className="aspect-video w-full rounded-xl border border-white/15" controls playsInline preload="none" poster={poster} src={video} aria-label="Ejemplo de cálculo de un plazo en Orbit" />
            <figcaption className="legend"><span>Orbit en 21 segundos</span>Demo ficticia</figcaption>
          </figure>
        </div>
        <ol className="sequence">
          {steps.map((step, i) => <li key={step.title}><small>0{i + 1}</small><h3>{step.title}</h3><p>{step.body}</p></li>)}
        </ol>
      </div>
    </section>
  );
}
