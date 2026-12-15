/**
 * The public origin, for absolute URLs in metadata, the sitemap and robots.txt.
 *
 * Set NEXT_PUBLIC_SITE_URL in production. On Vercel the production hostname is
 * used if it is not set; locally it falls back to localhost so `next dev` works
 * with no configuration.
 */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');

  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;

  return 'http://localhost:3000';
}

export const SITE_NAME = 'DentaCare';
export const SITE_TAGLINE = 'Care for your smile, without the phone call';
export const SITE_DESCRIPTION =
  'Book dental appointments from your phone, see real open times, message the clinic and join video visits. No phone calls, no waiting on hold.';
