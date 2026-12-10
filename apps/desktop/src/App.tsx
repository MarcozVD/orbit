/**
 * Minimal shell. Views (Hoy, kanban, lista, calendario, proyectos, agentes) are delivered by
 * builder-app in T4+; this file only proves the pipeline: React renders, Tailwind applies and
 * the types come from `crates/core` through `@orbit/shared` (L2.3).
 */
import type { Item, ItemKind, ProfileKind } from "@orbit/shared";
import { t } from "./i18n";

/** A few generated types, referenced so the Rust → TypeScript link is checked by `tsc`. */
const kinds: ItemKind[] = ["task", "event", "deadline"];
const profile: ProfileKind = "lawyer";
const example: Pick<Item, "kind" | "title" | "status"> = {
  kind: "deadline",
  title: "Recurso de reposición — proceso Pérez Demo",
  status: "todo",
};

export default function App() {
  return (
    <main className="flex h-full flex-col items-center justify-center gap-6 bg-slate-950 px-8 text-center text-slate-100">
      <header className="space-y-2">
        <h1 className="text-4xl font-semibold tracking-tight">{t("app.name")}</h1>
        <p className="max-w-xl text-balance text-slate-400">{t("app.tagline")}</p>
      </header>

      <section className="w-full max-w-xl space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-left">
        <h2 className="text-lg font-medium">{t("shell.title")}</h2>
        <p className="text-sm text-slate-400">{t("shell.body")}</p>

        <dl className="grid grid-cols-1 gap-2 pt-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-400">{t("shell.types")}</dt>
            <dd className="font-mono text-slate-200">
              {kinds.length + 1} ({profile})
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-slate-400">{t("shell.run.ui")}</dt>
            <dd className="font-mono text-xs text-slate-300">{t("shell.run.ui.cmd")}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-slate-400">{t("shell.run.app")}</dt>
            <dd className="font-mono text-xs text-slate-300">{t("shell.run.app.cmd")}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-slate-400">{t("shell.sample")}</dt>
            <dd className="font-mono text-xs text-slate-300">{t("shell.sample.cmd")}</dd>
          </div>
        </dl>

        <p className="rounded-lg bg-slate-950/70 p-3 font-mono text-xs text-slate-400">
          {example.kind} · {example.status} · {example.title}
        </p>
      </section>
    </main>
  );
}
