/** Canonical site URL — set in .env as VITE_PUBLIC_SITE_URL for sitemap & meta */
export function getSiteUrl(): string {
  const u = import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined;
  if (u && /^https?:\/\//i.test(u)) return u.replace(/\/$/, '');
  return 'https://vincentdigitalsolution.com';
}

/** Service area for local SEO copy, e.g. "New Jersey" or "Northern New Jersey" */
export function getServiceArea(): string {
  return (import.meta.env.VITE_SERVICE_AREA as string) || 'New Jersey';
}

/** Optional Google Maps embed src — set VITE_GOOGLE_MAPS_EMBED_URL in .env */
export function getMapsEmbedUrl(): string | undefined {
  const m = import.meta.env.VITE_GOOGLE_MAPS_EMBED_URL as string | undefined;
  return m && m.startsWith('https://') ? m : undefined;
}

export const SITE_NAME = 'Vincent Digital Solution';
