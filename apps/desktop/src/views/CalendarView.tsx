import { useMemo } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import esLocale from "@fullcalendar/core/locales/es";
import type { EventInput } from "@fullcalendar/core";
import type { Item } from "@orbit/shared";
import { GetStartedButton } from "@orbit/ui";
import { ViewHeader } from "../components/States.tsx";
import { useBoard } from "../board/BoardContext.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";

/** Items with a start go on their hour; items with only a `due_date` are all-day marks. */
function toEvents(items: Item[], selectedId: string | null): EventInput[] {
  return items
    .filter((i) => i.status !== "cancelled" && (i.starts_at || i.due_date))
    .map((i) => ({
      id: i.id,
      title: i.title,
      start: i.starts_at ?? i.due_date ?? undefined,
      end: i.starts_at ? (i.ends_at ?? undefined) : undefined,
      allDay: !i.starts_at,
      classNames: [i.due_date && !i.starts_at ? "orbit-ev-deadline" : "orbit-ev-timed", i.status === "done" ? "orbit-ev-done" : "", i.id === selectedId ? "orbit-ev-selected" : ""],
    }));
}

export function CalendarView({ onOpenItem }: { onOpenItem: (item: Item | null) => void }) {
  const { items } = useOrbit();
  const { selectedId } = useBoard();
  const events = useMemo(() => toEvents(items, selectedId), [items, selectedId]);
  return (
    <div>
      <ViewHeader
        title={t("calendar.title")}
        actions={
          <GetStartedButton variant="accent" size="sm" onClick={() => onOpenItem(null)}>
            {t("action.create")}
          </GetStartedButton>
        }
      />
      <div className="orbit-calendar rounded-card bg-surface p-4">
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          locales={[esLocale]}
          locale="es"
          firstDay={1}
          initialView="dayGridMonth"
          headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek" }}
          height="auto"
          events={events}
          eventDidMount={(info) => {
            // Lets the assistant highlight the block it just created (T34).
            info.el.dataset.itemId = info.event.id;
          }}
          eventClick={(info) => {
            const item = items.find((i) => i.id === info.event.id);
            if (item) onOpenItem(item);
          }}
          noEventsText={t("calendar.empty")}
        />
      </div>
    </div>
  );
}
