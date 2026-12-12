import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Text fields of a desktop app, not a web form (T77): no browser autofill, autocorrect,
 * autocapitalize or spellcheck squiggles. Spread before the caller's props.
 */
export const nativeField = {
  autoComplete: "off",
  autoCorrect: "off",
  autoCapitalize: "off",
  spellCheck: false,
} as const;
