import { useCallback, useEffect, useRef, useState } from "react";
import type { Item } from "@orbit/shared";
import { Button } from "@orbit/ui";
import { Sparkles } from "lucide-react";
import { arrive, reducedMotion } from "../motion/index.ts";
import { planStage, type StageStep } from "../lib/stage.ts";
import { useOrbitEvents } from "../notify/useOrbitEvents.ts";
import { t } from "../i18n.ts";

const BUFFER_MS = 350;

/** Finds the item on screen (the view may still be painting), brings it into sight and marks it. */
function revealItem(id: string, full: boolean): () => void {
  let attempts = 0;
  let timer = 0;
  const find = () => {
    const el = document.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(id)}"]`);
    if (!el) {
      attempts += 1;
      if (attempts < 30) timer = window.setTimeout(find, 200);
      return;
    }
    el.scrollIntoView({ block: "center", behavior: full && !reducedMotion() ? "smooth" : "auto" });
    arrive(el);
  };
  timer = window.setTimeout(find, full ? 380 : 60);
  return () => window.clearTimeout(timer);
}

/**
 * Plays what the assistant does where the person can see it (T42 Q8/Q19): each item it creates or
 * schedules is shown in its view, the first one in full and the rest in a quick cascade. Listens to
 * the bus (actor or item source = assistant), so it works the same for text, voice and flows.
 */
export function useStage(go: (section: string) => void, currentSection: string) {
  const [step, setStep] = useState<StageStep | null>(null);
  const timers = useRef<number[]>([]);
  const cancels = useRef<Array<() => void>>([]);
  const buffer = useRef<Item[]>([]);
  const flush = useRef<number>(0);
  const section = useRef(currentSection);
  section.current = currentSection;
  const plan = useRef<StageStep[]>([]);

  const stop = useCallback(() => {
    for (const id of timers.current) window.clearTimeout(id);
    for (const cancel of cancels.current) cancel();
    timers.current = [];
    cancels.current = [];
  }, []);

  const play = useCallback(
    (steps: StageStep[]) => {
      stop();
      plan.current = steps;
      let at = 0;
      for (const s of steps) {
        at += s.delay;
        timers.current.push(
          window.setTimeout(() => {
            setStep(s);
            if (section.current !== s.section) go(s.section);
            cancels.current.push(revealItem(s.itemId, s.full));
          }, at),
        );
      }
      timers.current.push(window.setTimeout(() => setStep(null), at + 2200));
    },
    [go, stop],
  );

  /** Jump to the end: last view, everything marked at once. */
  const skip = useCallback(() => {
    const steps = plan.current;
    stop();
    setStep(null);
    const last = steps.at(-1);
    if (!last) return;
    if (section.current !== last.section) go(last.section);
    for (const s of steps.filter((x) => x.section === last.section)) cancels.current.push(revealItem(s.itemId, false));
  }, [go, stop]);

  useOrbitEvents((event) => {
    if (event.name !== "item.created" && event.name !== "block.scheduled") return;
    const item = event.payload?.item as Item | undefined;
    if (!item || typeof item.id !== "string" || typeof item.title !== "string") return;
    // The local API signs as the person; what the assistant made carries `source: assistant`.
    if (event.actor?.kind !== "assistant" && item.source !== "assistant") return;
    buffer.current.push(item);
    window.clearTimeout(flush.current);
    flush.current = window.setTimeout(() => {
      const items = buffer.current;
      buffer.current = [];
      // The views read the shared store: ask for a refresh so what arrives is already painted.
      window.dispatchEvent(new Event("orbit:refresh"));
      play(planStage(items));
    }, BUFFER_MS);
  });

  useEffect(() => () => {
    stop();
    window.clearTimeout(flush.current);
  }, [stop]);

  return { step, skip };
}

/** A small line at the foot of the view while the assistant's work plays back; one click skips. */
export function StageChip({ step, onSkip }: { step: StageStep | null; onSkip: () => void }) {
  if (!step) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-5 z-30 flex justify-center" aria-live="polite">
      <div className="pointer-events-auto flex max-w-[min(560px,90%)] items-center gap-3 rounded-card border border-border bg-surface-2 py-1.5 pl-3 pr-1.5 text-[13px] relief-hover" data-testid="stage-chip">
        <Sparkles className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 truncate">
          <span className="text-muted-foreground">{step.undated ? t("stage.undated") : t("stage.done")} </span>
          {step.title}
        </span>
        <Button variant="ghost" size="xs" onClick={onSkip}>
          {t("assistant.skip")}
        </Button>
      </div>
    </div>
  );
}
