import profiles from "../../../../crates/store/data/profiles.json" with { type: "json" };

/** Built-in package metadata shared by Hoy and the profile-specific navigation. */
export function tradeCatalog(profileId: string | null | undefined) {
  return profiles.find(({ profile }) => profile.id === profileId);
}
