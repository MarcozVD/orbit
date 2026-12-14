import { useChoreography } from "./lib/choreography.ts";
import { useEffect } from "react";
import { installSmoothAnchors } from "./lib/anchors.ts";
import { Header } from "./sections/Header.tsx";
import { Hero } from "./sections/Hero.tsx";
import { Problem } from "./sections/Problem.tsx";
import { Inside } from "./sections/Inside.tsx";
import { LiveAssistant } from "./sections/LiveAssistant.tsx";
import { Gallery } from "./sections/Gallery.tsx";
import { Trades } from "./sections/Trades.tsx";
import { Versus } from "./sections/Versus.tsx";
import { Plans } from "./sections/Plans.tsx";
import { Faq } from "./sections/Faq.tsx";
import { Footer } from "./sections/Footer.tsx";

export function App() {
  useChoreography();
  useEffect(() => installSmoothAnchors(), []);
  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-frost focus:px-4 focus:py-2 focus:text-night"
      >
        Saltar al contenido
      </a>
      <Header />
      <main id="contenido">
        <Hero />
        <Problem />
        <Trades />
        <Inside />
        <LiveAssistant />
        <Gallery />
        <Versus />
        <Plans />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
