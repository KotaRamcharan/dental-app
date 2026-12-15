import Link from 'next/link';

import { LogoMark } from '@/components/icons';

export const metadata = { title: 'Page not found — DentaCare' };

/** Any unmatched URL on the public site. The dashboard has its own, inside its chrome. */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="card card-floating flex max-w-md flex-col items-center px-8 py-10 text-center">
        <LogoMark size={44} />
        <p className="mt-5 text-[13px] font-semibold tracking-widest text-aqua-ink">404</p>
        <h1 className="mt-1 text-[22px] font-bold tracking-tight text-navy">Page not found</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          That link doesn’t lead anywhere. It may have moved, or the address may have a typo.
        </p>
        <Link
          href="/"
          className="btn-aqua mt-6 rounded-full px-5 py-2.5 text-[14px] font-semibold transition-transform active:scale-[0.98]"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
