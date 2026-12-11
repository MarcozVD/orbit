import { Header } from "./sections/Header.tsx";
import { Hero } from "./sections/Hero.tsx";
import { HowItWorks } from "./sections/HowItWorks.tsx";
import { Differentials } from "./sections/Differentials.tsx";
import { Trades } from "./sections/Trades.tsx";
import { Plans } from "./sections/Plans.tsx";
import { Faq } from "./sections/Faq.tsx";
import { Footer } from "./sections/Footer.tsx";

export function App() {
  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-2 focus:text-ink"
      >
        Saltar al contenido
      </a>
      <Header />
      <main id="contenido">
        <Hero />
        <HowItWorks />
        <Differentials />
        <Trades />
        <Plans />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
