/**
 * The "Avisos" block of Configuración (T31): a switch and two hour pickers for the quiet window.
 * Kept out of `PageViews.tsx` so other work on that file does not collide; it mounts as one line.
 */

import { useEffect, useState } from "react";
import { Button, useToast } from "@orbit/ui";
import type { QuietHours } from "@orbit/shared";
import { t } from "../i18n.ts";
import { currentQuietHours, loadQuietHours, saveQuietHours, useQuietHours } from "./quietSettings.ts";

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

const label = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

export function QuietHoursSettings() {
  const saved = useQuietHours();
  const [hours, setHours] = useState<QuietHours>(saved);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    void loadQuietHours();
  }, []);

  useEffect(() => {
    setHours(saved);
  }, [saved]);

  async function commit(next: QuietHours) {
    if (next.start_hour === next.end_hour) {
      toast(t("settings.notifications.same"));
      return;
    }
    setHours(next);
    setSaving(true);
    try {
      await saveQuietHours(next);
    } catch {
      toast(t("settings.notifications.error"));
      setHours(currentQuietHours());
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-card border border-border bg-surface p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="label-mono">{t("settings.notifications")}</h2>
        <Button
          variant={hours.enabled ? "default" : "outline"}
          size="sm"
          aria-pressed={hours.enabled}
          disabled={saving}
          onClick={() => void commit({ ...hours, enabled: !hours.enabled })}
        >
          {hours.enabled ? t("settings.notifications.on") : t("settings.notifications.off")}
        </Button>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("settings.notifications.start")}</span>
          <select
            aria-label={t("settings.notifications.start")}
            value={hours.start_hour}
            disabled={!hours.enabled || saving}
            onChange={(event) => void commit({ ...hours, start_hour: Number(event.target.value) })}
            className="h-10 rounded-field border border-border bg-surface px-3 text-sm"
          >
            {HOURS.map((hour) => (
              <option key={hour} value={hour}>
                {label(hour)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("settings.notifications.end")}</span>
          <select
            aria-label={t("settings.notifications.end")}
            value={hours.end_hour}
            disabled={!hours.enabled || saving}
            onChange={(event) => void commit({ ...hours, end_hour: Number(event.target.value) })}
            className="h-10 rounded-field border border-border bg-surface px-3 text-sm"
          >
            {HOURS.map((hour) => (
              <option key={hour} value={hour}>
                {label(hour)}
              </option>
            ))}
          </select>
        </label>
        <p className="pb-2 text-sm text-muted-foreground" role="status">
          {hours.enabled
            ? `${label(hours.start_hour)} – ${label(hours.end_hour)}${hours.start_hour > hours.end_hour ? ` · ${t("settings.notifications.crosses")}` : ""}`
            : t("settings.notifications.offHint")}
        </p>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{t("settings.notifications.hint")}</p>
    </section>
  );
}
