import { ClerkProvider } from '@clerk/nextjs';
import type { Metadata, Viewport } from 'next';

import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, siteUrl } from '@/lib/site';

import './globals.css';

/**
 * Site-wide defaults. Pages set their own full title (the legal pages already
 * do, as "Terms of Service — DentaCare"), so there is deliberately no
 * `title.template` — it would double the suffix.
 *
 * The Open Graph and Twitter images come from the `opengraph-image` and
 * `twitter-image` files in this folder, which Next wires up on its own.
 */
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
  },
};

/** The design is light-only, so the browser chrome and form controls should be too. */
export const viewport: Viewport = {
  themeColor: '#f7fbff',
  colorScheme: 'light',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <ClerkProvider>{children}</ClerkProvider>
      </body>
    </html>
  );
}
