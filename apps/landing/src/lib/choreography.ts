import { useLayoutEffect, useRef } from "react";
import { gsap, MEDIA, ScrollTrigger } from "./motion.ts";

// Pin only the content. The outer section remains a stable destination for hash links.
export function useScrollSequence(count: number, select: (index: number) => void) {
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const section = root.current!;
    const stage = section.querySelector<HTMLElement>(".wrap")!;
    const mm = gsap.matchMedia();
    mm.add(MEDIA.motion, () => {
      const entries = stage.querySelectorAll(".directory button");
      gsap.from(entries, {
        x: -32, opacity: .45, duration: .65, stagger: .045, ease: "power3.out",
        scrollTrigger: { trigger: entries[0], start: "top 94%", toggleActions: "play none none reverse" },
      });
      const figure = stage.querySelector<HTMLElement>("figure, .blueprint")!;
      gsap.from(figure, {
        xPercent: 14, rotationY: -26, rotationZ: 3, scale: .8, transformPerspective: 1150,
        ease: "none", scrollTrigger: { trigger: figure, start: "top bottom", end: "top 32%", scrub: .35 },
      });
    });
    mm.add(MEDIA.motion + " and (min-width: 850px) and (min-height: 700px)", () => {
      let last = 0;
      const travel = () => Math.round((count - 1) * innerHeight * .32);
      ScrollTrigger.create({
        trigger: stage, pin: stage, anticipatePin: 1, invalidateOnRefresh: true,
        start: () => "top " + Math.max(84, (innerHeight - stage.offsetHeight + 76) / 2) + "px",
        end: () => "+=" + travel(),
        onUpdate: ({ progress }) => {
          const next = Math.round(progress * (count - 1));
          // Explicit clicks stay in control until the next scroll boundary.
          if (last === next) return;
          last = next;
          select(next);
        },
      });
    });
    return () => mm.revert();
  }, [count, select]);
  return root;
}

export function useChoreography() {
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(MEDIA.motion, () => {
      for (const section of document.querySelectorAll(".chapter")) {
        const title = section.querySelector("h2")!;
        const label = section.querySelector(".index")!;
        gsap.from(label, {
          x: -36, opacity: .35, ease: "none",
          scrollTrigger: { trigger: label, start: "top 99%", end: "top 76%", scrub: .25 },
        });
        gsap.from(title, {
          yPercent: 45, rotationX: -32, opacity: .4, transformPerspective: 800, ease: "power1.out",
          scrollTrigger: { trigger: title, start: "top 98%", end: "top 66%", scrub: .3 },
        });
      }
      gsap.from("#problema figure", {
        xPercent: 22, rotationY: -32, scale: .7, transformPerspective: 1100, ease: "none",
        scrollTrigger: { trigger: "#problema figure", start: "top bottom", end: "top 30%", scrub: .4 },
      });
      for (const selector of [".sequence li", "#preguntas details", ".estimator > *", "#descarga nav a"]) {
        const items = document.querySelectorAll(selector);
        gsap.from(items, {
          y: 34, opacity: .35, stagger: .045, duration: .65, ease: "power3.out",
          scrollTrigger: { trigger: items[0], start: "top 98%", toggleActions: "play none none reverse" },
        });
      }
      const tilt = gsap.quickTo("#vistas figure button[aria-label='Ampliar captura']", "rotationY", { duration: .45, ease: "power3.out" });
      const gallery = document.querySelector<HTMLElement>("#vistas figure")!;
      const move = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return;
        const bounds = gallery.getBoundingClientRect();
        tilt(((event.clientX - bounds.left) / bounds.width - .5) * 16);
      };
      const leave = () => tilt(0);
      gallery.addEventListener("pointermove", move);
      gallery.addEventListener("pointerleave", leave);
      return () => {
        gallery.removeEventListener("pointermove", move);
        gallery.removeEventListener("pointerleave", leave);
      };
    });
    // Downstream triggers need the final heights of both pinned sequences.
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    return () => mm.revert();
  }, []);
}
