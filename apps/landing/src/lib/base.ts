/**
 * Public files live under the site's base path: `/` locally, `/orbit/` on GitHub Pages (T73).
 * `import.meta.env.BASE_URL` always ends with a slash.
 */
export function asset(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, "")}`;
}

/** The public repository; the beta call points here until there is an installer. */
export const REPO_URL = "https://github.com/MarcozVD/orbit";
