import { useEffect, useRef, useState, type ReactNode } from "react";
import { enterView, exitView, revealIn } from "./index.ts";

/**
 * Swaps the view with a fade: the old one leaves (kept as it was), the new one enters and its marked
 * items rise in order. The frame around it never blinks. Same `id` = same view, it just keeps updating.
 */
export function ViewTransition({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<{ id: string; node: ReactNode }>({ id, node: children });
  const live = shown.id === id;

  // A new id: let the old view leave, then show the new one.
  useEffect(() => {
    if (shown.id === id) return;
    return exitView(ref.current, () => setShown({ id, node: children }));
    // `children` is read when the exit ends; a later change of `id` restarts this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // The new view is on screen: enter it.
  useEffect(() => {
    if (shown.id !== id) return;
    const stopEnter = enterView(ref.current);
    const stopReveal = revealIn(ref.current);
    return () => {
      stopEnter();
      stopReveal();
    };
  }, [shown.id, id]);

  return (
    <div ref={ref} className={className}>
      {live ? children : shown.node}
    </div>
  );
}
