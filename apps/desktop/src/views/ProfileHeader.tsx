/**
 * The header of "Sobre mí" and "Cuenta" (T50 Q31): they read as a profile. A band in the theme ink
 * (or the chosen accent), the initials, the name and trade, and three figures from the store.
 */
import type { ReactNode } from "react";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { tDynamic } from "../i18n.ts";
import { profileFigures, recentItems } from "./dashboard.ts";

/** What moved lately, under the profile (T50 Q31: the page looked empty). Read-only. */
export function RecentActivity() {
  const { items, spaces, projects } = useOrbit();
  const rows = recentItems(items, 8);
  return (
    <section data-reveal className="panel p-4" aria-labelledby="about-activity">
      <h2 id="about-activity" className="label-mono">Actividad reciente</h2>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-muted-foreground">Aún no hay movimiento.</p>
      ) : (
        <ul className="mt-3 grid gap-x-6 gap-y-1 md:grid-cols-2">
          {rows.map((item) => {
            const where = projects.find((p) => p.id === item.project_id)?.name ?? spaces.find((s) => s.id === item.space_id)?.name;
            return (
              <li key={item.id} className="flex items-center justify-between gap-3 border-b border-border py-2 last:border-b-0 md:[&:nth-last-child(2)]:border-b-0">
                <span className="min-w-0">
                  <span className="block truncate text-[13px]">{item.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{where} · {item.updated_at.slice(0, 10)}</span>
                </span>
                <span className="shrink-0 rounded-field border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">{tDynamic("status", item.status)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "·";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function ProfileHeader({ name, aside }: { name: string; aside?: ReactNode }) {
  const { profile, items, spaces } = useOrbit();
  const figures = profileFigures(items, new Date());
  const shown = name.trim() || profile?.name || "Tu perfil";
  const stats = [
    { label: "Hechas este mes", value: figures.doneMonth },
    { label: "Vencen en 7 días", value: figures.dueSoon },
    { label: "Abiertas", value: figures.open },
    { label: "Espacios", value: spaces.length },
  ];
  return (
    <section data-reveal className="panel overflow-hidden" aria-label="Perfil" data-testid="profile-header">
      <div
        className="h-24 border-b border-border"
        style={{ background: "linear-gradient(120deg, color-mix(in oklab, var(--brand) 16%, var(--surface-2)) 0%, var(--surface-2) 55%, color-mix(in oklab, var(--brand) 8%, var(--surface-2)) 100%)" }}
        aria-hidden
      />
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4 px-6 pb-5">
        <div className="-mt-10 flex size-20 shrink-0 items-center justify-center rounded-full border-4 border-surface bg-brand text-[26px] font-semibold text-brand-foreground relief" aria-hidden>
          {initials(shown)}
        </div>
        <div className="min-w-0 flex-1 pt-3">
          <h1 className="truncate text-[22px] font-semibold leading-tight tracking-tight">{shown}</h1>
          <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{profile ? `${profile.name} · ${spaces.map((s) => s.name).join(", ")}` : "Sin oficio elegido"}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="min-w-[88px]">
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className="text-[20px] font-semibold leading-tight tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
        {aside ? <div className="w-full sm:w-auto">{aside}</div> : null}
      </div>
    </section>
  );
}
