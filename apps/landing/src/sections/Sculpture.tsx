import { useEffect, useRef, useState } from "react";
import { Scale, GraduationCap, ChartColumn, HeartPulse, Orbit } from "lucide-react";
import { prefersReducedMotion } from "../lib/motion.ts";
import { hasWebGL } from "../lib/webgl.ts";

export function Sculpture({ shape }: { shape: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const Icon = [Scale, GraduationCap, ChartColumn, HeartPulse, Orbit][shape]!;
  useEffect(() => {
    const el = canvas.current;
    if (!el || prefersReducedMotion() || !hasWebGL()) return;
    let disposed = false;
    let scene: ReturnType<typeof import("../hero/sculpture.ts").createSculpture> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      void import("../hero/sculpture.ts").then(({ createSculpture }) => {
        if (disposed) return;
        scene = createSculpture(el);
        setReady(true);
      }).catch(() => setReady(false));
    }, { rootMargin: "300px" });
    observer.observe(el);
    return () => {
      disposed = true;
      observer.disconnect();
      scene?.dispose();
    };
  }, []);
  return (
    <div className="sculpture">
      <canvas ref={canvas} tabIndex={ready ? 0 : -1} aria-label="Figura 3D. Arrastra o usa las flechas izquierda y derecha para girar. Inicio restablece el giro." data-shape={shape} className="absolute inset-0 size-full" />
      {ready && <span aria-hidden="true" className="drag-hint">↔ Arrastra para girar</span>}
      {!ready && <Icon size={140} strokeWidth={0.7} />}
    </div>
  );
}
