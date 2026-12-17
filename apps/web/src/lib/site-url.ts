/** Public address of the site, for canonical links, Open Graph and structured data. */
export function siteUrl(): URL | null {
  const raw = process.env.SITE_URL;
  if (!raw) return null;
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}
