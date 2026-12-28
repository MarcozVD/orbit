import profiles from "../../../../crates/store/data/profiles.json" with { type: "json" };

/** A profile with a formula of its own can add the formula module. */
export const DEFAULT_FORMULA: Record<string, string> = { "profile:doctor": "weight-dose" };

/** Built-in package metadata shared by Hoy and the profile-specific navigation. */
export function tradeCatalog(profileId: string | null | undefined) {
  return profiles.find(({ profile }) => profile.id === profileId);
}
