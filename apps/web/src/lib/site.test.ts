import { afterEach, describe, expect, it, vi } from 'vitest';

import { siteUrl } from './site';

describe('siteUrl', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('prefers the explicit setting and drops trailing slashes', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://dentacare.example/');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'ignored.vercel.app');
    expect(siteUrl()).toBe('https://dentacare.example');
  });

  it('falls back to the Vercel production host, always over https', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'dentacare.vercel.app');
    expect(siteUrl()).toBe('https://dentacare.vercel.app');
  });

  it('does not double a scheme that was already there', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'https://dentacare.vercel.app/');
    expect(siteUrl()).toBe('https://dentacare.vercel.app');
  });

  it('uses localhost when nothing is configured, so dev needs no setup', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', '');
    expect(siteUrl()).toBe('http://localhost:3000');
  });
});
