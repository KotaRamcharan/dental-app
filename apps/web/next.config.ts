import { withSentryConfig } from "@sentry/nextjs";
import type { NextConfig } from "next";

/**
 * Headers that cannot break a page, on every route. Deliberately absent: a
 * Content-Security-Policy. A correct one for Clerk and Sentry needs nonces and
 * checking in a real browser, and a wrong one fails sign-in silently — add it
 * with that testing, not blind.
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Nothing here is meant to be framed, and the staff dashboard must not be.
  { key: 'X-Frame-Options', value: 'DENY' },
  // The web app never uses these; the mobile app does its own calls.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default withSentryConfig(nextConfig, {
  org: "codesistency-gs",
  project: "dental-app-web",

  // Source maps: without this, production stack traces are minified noise.
  // Build-time secret, separate from the DSN — set it in CI / Vercel.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  widenClientFileUpload: true,

  silent: !process.env.CI,
});
