export type DesktopFont = "geist" | "system" | "serif";

export interface DesktopPreferences {
  /** null keeps the accent defined by the active theme. */
  accent: string | null;
  font: DesktopFont;
}

const KEY = "orbit.desktop.preferences.v1";
const DEFAULTS: DesktopPreferences = { accent: null, font: "geist" };
type SettingsStorage = Pick<Storage, "getItem" | "setItem">;

function isFont(value: unknown): value is DesktopFont {
  return value === "geist" || value === "system" || value === "serif";
}

function isAccent(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && /^#[\da-f]{6}$/i.test(value));
}

export function readDesktopPreferences(storage: SettingsStorage): DesktopPreferences {
  try {
    const value = JSON.parse(storage.getItem(KEY) ?? "{}") as Partial<DesktopPreferences> | null;
    return {
      accent: isAccent(value?.accent) ? value.accent : DEFAULTS.accent,
      font: isFont(value?.font) ? value.font : DEFAULTS.font,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveDesktopPreferences(storage: SettingsStorage, value: DesktopPreferences): DesktopPreferences {
  if (!isAccent(value.accent)) throw new Error("Escoge un color hexadecimal de seis dígitos.");
  if (!isFont(value.font)) throw new Error("Escoge una tipografía disponible.");
  const saved = { accent: value.accent?.toLowerCase() ?? null, font: value.font };
  try {
    storage.setItem(KEY, JSON.stringify(saved));
  } catch {
    throw new Error("No se pudo guardar la personalización en este equipo.");
  }
  return saved;
}
