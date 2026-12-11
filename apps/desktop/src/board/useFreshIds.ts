import { useEffect, useRef, useState } from "react";
import { newIds } from "../lib/fresh.ts";

/** Ids that showed up after the first load, kept for `ms` so the beam can play (never on the first load). */
export function useFreshIds(ids: string[], ms = 6000): Set<string> {
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const key = ids.join("|");
  const latest = useRef(ids);
  latest.current = ids;
  useEffect(() => {
    const result = newIds(seen.current, latest.current);
    seen.current = result.seen;
    if (result.fresh.length === 0) return;
    setFresh((prev) => new Set([...prev, ...result.fresh]));
    const timer = window.setTimeout(() => setFresh((prev) => new Set([...prev].filter((id) => !result.fresh.includes(id)))), ms);
    return () => window.clearTimeout(timer);
  }, [key, ms]);
  return fresh;
}
