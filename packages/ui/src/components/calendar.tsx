import { DayPicker, type DayPickerProps } from "react-day-picker";
import { es } from "react-day-picker/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../lib/utils";

/**
 * The shadcn Calendar (Base UI variant, MIT, built on React DayPicker) dressed with Orbit's tokens:
 * flat, 1 px borders, 8/6 px corners, week starting on Monday, Spanish. `modifiers` / `modifiersClassNames`
 * let the caller mark days (dots for days that hold something).
 */
export type CalendarProps = DayPickerProps;

export function Calendar({ className, classNames, showOutsideDays = true, ...props }: CalendarProps) {
  return (
    <DayPicker
      locale={es}
      weekStartsOn={1}
      showOutsideDays={showOutsideDays}
      className={cn("p-1", className)}
      components={{
        Chevron: ({ orientation }) => (orientation === "left" ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />),
      }}
      classNames={{
        root: "w-full",
        months: "relative flex flex-col gap-4",
        month: "flex w-full flex-col gap-3",
        month_caption: "flex h-9 items-center justify-center",
        caption_label: "text-sm font-semibold capitalize",
        nav: "absolute inset-x-0 top-0 flex h-9 items-center justify-between",
        button_previous: "flex size-8 cursor-pointer items-center justify-center rounded-control border border-border bg-surface text-muted-foreground hover:bg-muted hover:text-foreground",
        button_next: "flex size-8 cursor-pointer items-center justify-center rounded-control border border-border bg-surface text-muted-foreground hover:bg-muted hover:text-foreground",
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "flex-1 pb-1 text-center text-[11px] font-medium uppercase text-muted-foreground",
        week: "mt-1 flex w-full",
        day: "relative flex flex-1 items-center justify-center p-0 text-center text-sm",
        day_button: "relative flex size-9 cursor-pointer items-center justify-center rounded-control border border-transparent transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
        selected: "[&>button]:border-accent [&>button]:bg-accent [&>button]:text-accent-foreground [&>button:hover]:bg-accent",
        today: "[&>button]:border-border [&>button]:bg-muted [&>button]:font-semibold",
        outside: "text-muted-foreground/60",
        disabled: "text-muted-foreground/40",
        hidden: "invisible",
        ...classNames,
      }}
      {...props}
    />
  );
}
