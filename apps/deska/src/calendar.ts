import rules from "../../../rules/co/lawyer/terms.json";
import recess from "../../../rules/co/judicial-recess.json";
import { createCalendar, type HolidayYear, type RuleTable } from "./deadline.ts";

// Vite bundles these repository files into the static panel. No runtime data requests.
const holidays = import.meta.glob<{ data: HolidayYear }>("../../../rules/co/holidays/*.json", {
  eager: true,
  import: "default",
});

export const calendar = createCalendar(rules.data as RuleTable, Object.values(holidays).map(({ data }) => data), recess.data);
