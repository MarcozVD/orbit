import { Component, type ErrorInfo, type ReactNode } from "react";
import { t } from "../i18n.ts";

/** Root boundary: a crash in any view shows this screen instead of a blank window. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Tauri shows stderr in the terminal; this is the only trace of why the screen appeared.
    console.error("orbit: render failed", error, info.componentStack); // HUECO: no crash reporting yet; the console is the only trace.
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex h-full flex-col items-center justify-center gap-4 bg-background p-8 text-center text-foreground">
        <h1 className="text-xl font-semibold">{t("error.title")}</h1>
        <p className="max-w-md text-sm text-muted-foreground">{t("error.body")}</p>
        <button type="button" className="cursor-pointer rounded-control bg-accent px-4 py-2 text-sm text-accent-foreground" onClick={() => window.location.reload()}>
          {t("error.reload")}
        </button>
      </div>
    );
  }
}
