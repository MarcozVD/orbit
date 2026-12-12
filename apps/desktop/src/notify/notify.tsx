import { useEffect, useState } from "react";
import { sileo, Toaster } from "sileo";
import "sileo/styles.css";
import type { Notice } from "./mapping.ts";
import { positionForWidth, type NoticePosition } from "./position.ts";

const MAX_VISIBLE = 3;
const DEFAULT_MS = 6000;

const visible: string[] = [];
const listeners = new Set<(text: string) => void>();

/** Drops the oldest notice so at most `MAX_VISIBLE` are on screen. */
function reserve(id: string, ms: number | null) {
  visible.push(id);
  while (visible.length > MAX_VISIBLE) {
    const oldest = visible.shift();
    if (oldest) sileo.dismiss(oldest);
  }
  if (ms !== null) {
    window.setTimeout(() => {
      const at = visible.indexOf(id);
      if (at >= 0) visible.splice(at, 1);
    }, ms + 1000);
  }
}

export interface ShowOptions {
  position: NoticePosition;
  onAction?: (target: string) => void;
}

/** The app's only door to the notification library (T18): swap Sileo here and nothing else changes. */
export const notify = {
  show(notice: Notice, { position, onAction }: ShowOptions) {
    const duration = notice.persistent ? null : DEFAULT_MS;
    const { target, actionLabel } = notice;
    const button = target && actionLabel ? {
      title: actionLabel,
      onClick: () => {
        onAction?.(target);
        sileo.dismiss(id);
      },
    } : undefined;
    const options = {
      title: notice.title,
      description: notice.description,
      position,
      duration,
      // Keep pending actions accessible without hovering over a collapsed toast (DEMO step 6).
      autopilot: notice.persistent && button ? { expand: 0, collapse: 0 } : undefined,
      button,
    };
    const id = sileo[notice.kind](options);
    reserve(id, duration);
    const spoken = notice.description ? `${notice.title}. ${notice.description}` : notice.title;
    listeners.forEach((fn) => fn(spoken));
  },
  clear() {
    visible.length = 0;
    sileo.clear();
    listeners.forEach((fn) => fn(""));
  },
};

/** Sileo documents no ARIA, so a polite live region repeats every notice for screen readers. */
function LiveRegion() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    const fn = (text: string) => setMessage(text);
    listeners.add(fn);
    return () => void listeners.delete(fn);
  }, []);
  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="notice-live">
      {message}
    </div>
  );
}

/** Position that follows the window width, live (`matchMedia`, no resize polling). */
export function useNoticePosition(): NoticePosition {
  const [position, setPosition] = useState(() => positionForWidth(window.innerWidth));
  useEffect(() => {
    const queries = [1280, 1024, 640].map((w) => window.matchMedia(`(min-width: ${w}px)`));
    const update = () => setPosition(positionForWidth(window.innerWidth));
    queries.forEach((q) => q.addEventListener("change", update));
    return () => queries.forEach((q) => q.removeEventListener("change", update));
  }, []);
  return position;
}

/** Mounted once at the root. `titleBar` keeps top notices below the own title bar. */
export function NoticeHost({ dark, position, titleBar }: { dark: boolean; position: NoticePosition; titleBar: boolean }) {
  return (
    <>
      <Toaster
        position={position}
        theme={dark ? "dark" : "light"}
        offset={{ top: titleBar ? 60 : 12, bottom: 92, right: 16, left: 64 }}
      />
      <LiveRegion />
    </>
  );
}
