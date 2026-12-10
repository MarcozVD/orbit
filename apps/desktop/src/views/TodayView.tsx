import { useMemo } from "react";
import { TodayScreen, useToast, type PlanBlock } from "@orbit/ui";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { buildToday, summarize } from "../lib/today.ts";
import { t } from "../i18n.ts";

const DATE = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" });

/** Block status back to the item status that stores it (see `blockStatus` in `lib/today.ts`). */
const STATUS_FOR = { suggested: "backlog", accepted: "todo", dismissed: "cancelled" } as const;

export function TodayView({ dark }: { dark: boolean }) {
  const { items, projects, profile, today, phase, reload, moveItem, loadCalculation } = useOrbit();
  const toast = useToast();
  const model = useMemo(() => buildToday(items, projects, today, profile?.vocabulary.event), [items, projects, today, profile]);
  const empty = model.deadlines.length === 0 && model.plan.length === 0 && model.agenda.length === 0;

  const onPlanChange = (blocks: PlanBlock[]) => {
    const changed = blocks.find((b) => model.plan.find((p) => p.id === b.id)?.status !== b.status);
    if (!changed) return;
    moveItem(changed.id, STATUS_FOR[changed.status]).catch(() => toast(t("toast.failed"), "error"));
  };

  return (
    <div className="flex min-h-full flex-col">
      <TodayScreen
        state={phase === "loading" ? "loading" : phase === "error" ? "error" : empty ? "empty" : "ready"}
        data={{
          greetingName: "",
          dateLabel: DATE.format(new Date(`${today}T12:00:00`)),
          summary: summarize(model),
          plan: model.plan,
          deadlines: model.deadlines.map((d) => ({ ...d, calculation: undefined })),
          agenda: model.agenda,
        }}
        dark={dark}
        onRetry={() => void reload()}
        onPlanChange={onPlanChange}
        assistantUnavailable={t("assistant.none")}
        loadCalculation={loadCalculation}
      />
    </div>
  );
}
