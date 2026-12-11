/**
 * Where "Cambiar plan" leads: the public landing page, set per build with `VITE_ORBIT_LANDING_URL`.
 * HUECO: the landing is not published yet, so there is no URL; until then the button is off and says so.
 */
export const LANDING_URL: string = (import.meta.env.VITE_ORBIT_LANDING_URL as string | undefined) ?? "";
