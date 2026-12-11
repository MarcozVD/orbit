/** Enter submits a composer; Shift+Enter and IME confirmation stay with the browser. */
export function isComposerSubmit(event: Pick<KeyboardEvent,
  "key" | "isComposing" | "keyCode" | "repeat" | "shiftKey" | "ctrlKey" | "altKey" | "metaKey" | "defaultPrevented"
>): boolean {
  return event.key === "Enter" && !event.isComposing && event.keyCode !== 229
    && !event.repeat && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey
    && !event.defaultPrevented;
}

/** Call after dismissal to return focus without moving the scroll position. */
export function returnFocusTo(opener: HTMLElement | null, fallback?: () => HTMLElement | null): () => void {
  return () => {
    const target = opener?.isConnected && !opener.matches(":disabled") ? opener : fallback?.();
    if (target?.isConnected) target.focus({ preventScroll: true });
  };
}
