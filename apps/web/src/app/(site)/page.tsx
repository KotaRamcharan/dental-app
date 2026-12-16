import type { Metadata } from 'next';
import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import type { CSSProperties } from 'react';

import threeScreens from '@/assets/app-three-screens.png';

import {
  CalendarIcon,
  ChatIcon,
  ClipboardIcon,
  HeartPulseIcon,
  LogoMark,
  SparkleIcon,
  ToothIcon,
  UsersIcon,
  VideoIcon,
} from '@/components/icons';
import { HeroVideo } from '@/components/site/landing-hero-video';
import { StoreBadges } from '@/components/site/site-layout';
import { Reveal } from '@/components/site/site-motion';
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from '@/lib/site';

const stagger = (i: number): CSSProperties => ({ '--i': i }) as CSSProperties;

/**
 * Public landing page.
 *
 * Every claim here is one the built product actually delivers. In particular it
 * does NOT promise appointment reminders (Phase 11 is unbuilt — no cron route,
 * no push_tokens table) or anything payment-related (there is no billing code
 * anywhere). Adding a claim here means adding the feature first.
 *
 * The page opens on a looping video (public/video, rendered from the app
 * screenshots by scripts/render-hero-video.py). Its captions obey the same rule
 * as the copy: nothing the product does not do.
 *
 * The device shots below it are imported, not referenced by URL. That is what
 * makes them cache-proof: the bundler content-hashes the filename, so replacing
 * a PNG changes its URL and no browser can serve a stale one. It also means the
 * intrinsic size comes from the file, so a re-export of a different size needs
 * no code change.
 *
 * They are exported with transparent backgrounds and no baked shadow, which is
 * why they sit straight on the page wash. An opaque export would show as a
 * rectangle.
 */

const FEATURES = [
  {
    icon: <CalendarIcon />,
    title: 'Book without calling',
    body: 'See the times the practice actually has open and confirm one. No phone call, no callback, no request sitting in a queue.',
  },
  {
    icon: <VideoIcon />,
    title: 'Video consultations',
    body: 'Book a teleconsult and join from your phone five minutes before it starts. For the questions that never needed a drive across town.',
  },
  {
    icon: <ChatIcon />,
    title: 'Message the clinic',
    body: 'One secure conversation with the practice, with photos when a picture explains it faster. Replies come from the clinic team.',
  },
  {
    icon: <ClipboardIcon />,
    title: 'Intake, once',
    body: 'Allergies, medications and conditions filled in on your phone instead of on a clipboard — and kept current between visits.',
  },
  {
    icon: <HeartPulseIcon />,
    title: 'Aftercare that stays put',
    body: 'Post-op instructions from your visit live in the app. No more calling at 11pm to ask what you were told this morning.',
  },
  {
    icon: <UsersIcon />,
    title: 'The whole household',
    body: 'Add profiles for your children or anyone in your care, and book for any of them from your own account.',
  },
];

const STEPS = [
  {
    n: '1',
    title: 'Sign in',
    body: 'With Apple or Google. No password to invent, and none for us to lose.',
  },
  {
    n: '2',
    title: 'Tell us about you',
    body: 'Four short screens. Medical history is optional and can wait until you have a minute.',
  },
  {
    n: '3',
    title: 'Pick a real time',
    body: 'Live openings from the practice calendar. Confirm, and it is booked — instantly, no approval step.',
  },
];

export const metadata: Metadata = {
  title: `${SITE_NAME} — ${SITE_TAGLINE}`,
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
};

export default function Landing() {
  return (
    <main className="overflow-x-clip">
      {/* ---------- hero ---------- */}
      <section className="mx-auto max-w-6xl px-5 pt-12 sm:px-8 sm:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
          <div className="max-w-[660px]">
            <span
              className="anim-rise inline-flex items-center gap-2 rounded-full border border-hairline bg-white px-3.5 py-1.5 text-[13px] font-semibold text-aqua-ink shadow-[0_2px_10px_rgba(7,90,146,0.06)]"
              style={stagger(0)}
            >
              <ToothIcon width={15} height={15} />
              Patient app for DentaCare Clinic
            </span>

            <h1
              className="anim-rise mt-6 text-[33px] leading-[1.08] font-bold tracking-[-0.03em] text-navy sm:text-[52px] sm:leading-[1.05] sm:tracking-[-0.035em]"
              style={stagger(1)}
            >
              Care for your smile,
              <br />
              without{' '}
              <span className="whitespace-nowrap text-aqua-ink">the phone call.</span>
            </h1>

            <p
              className="anim-rise mt-6 text-[17.5px] leading-relaxed text-muted"
              style={stagger(2)}
            >
              Real appointment times, your medical history, secure messaging with the clinic and
              video consultations — in one app. Booking, intake and follow-up, without the
              clipboard.
            </p>

            <div
              className="anim-rise mt-9 flex flex-nowrap items-center gap-2.5 sm:gap-3"
              style={stagger(3)}
            >
              <StoreBadges />
            </div>

            <p className="anim-rise mt-5 text-[13.5px] text-muted" style={stagger(4)}>
              Free to use. Treatment is billed by the practice, never in the app.
            </p>
          </div>

          {/* The opening video. Its poster is the LCP element — see HeroVideo. */}
          <HeroVideo />
        </div>
      </section>

      {/* ---------- features ---------- */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-10 px-5 pt-24 sm:px-8 sm:pt-32">
        <Reveal>
          <SectionHeading
            eyebrow="What it does"
            title="The three things the clinic runs on phone calls for"
            body="Booking, intake and follow-up — plus the consultations that never needed to be in person."
          />
        </Reveal>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i} className="h-full">
              <article className="card group h-full p-7 transition-all duration-300 ease-out hover:-translate-y-1 hover:border-aqua/40 hover:shadow-[0_14px_32px_rgba(7,90,146,0.12)]">
                <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-powder text-aqua-ink transition-transform duration-300 ease-out group-hover:scale-105 group-hover:bg-aqua/15">
                  {f.icon}
                </span>
                <h3 className="mt-5 text-[17px] font-semibold text-navy transition-colors duration-200 group-hover:text-deep">
                  {f.title}
                </h3>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-muted">{f.body}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------- how it works ---------- */}
      <section
        id="how-it-works"
        className="mx-auto max-w-6xl scroll-mt-10 px-5 pt-24 sm:px-8 sm:pt-32"
      >
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
          <Reveal variant="scale">
            <Showcase
              src={threeScreens}
              alt="Sign-in, home and appointments screens from the DentaCare app"
              className="transition-transform duration-500 ease-out hover:-translate-y-1 lg:scale-[1.06]"
            />
          </Reveal>

          <div>
            <Reveal>
              <SectionHeading
                eyebrow="Getting started"
                title="From signed out to booked in under two minutes"
                body="No forms to print, no hold music, no waiting on a callback to know whether Tuesday works."
              />
            </Reveal>

            <ol className="mt-10 space-y-7">
              {STEPS.map((s, i) => (
                <Reveal key={s.n} as="li" delay={i + 1} className="group flex gap-4">
                  <span className="btn-aqua flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-bold transition-transform duration-200 ease-out group-hover:scale-110">
                    {s.n}
                  </span>
                  <div>
                    <h3 className="text-[16.5px] font-semibold text-navy transition-colors duration-200 group-hover:text-aqua-ink">
                      {s.title}
                    </h3>
                    <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">{s.body}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ---------- AI assistant, with its limits stated up front ---------- */}
      <section className="mx-auto max-w-6xl px-5 pt-24 sm:px-8 sm:pt-32">
        <Reveal>
          <div className="card card-floating overflow-hidden transition-shadow duration-300 hover:shadow-[0_18px_40px_rgba(7,90,146,0.14)]">
            <div className="grid gap-10 p-8 sm:p-12 lg:grid-cols-[1fr_0.85fr]">
              <div>
                <span className="anim-float flex h-11 w-11 items-center justify-center rounded-[14px] bg-powder text-aqua-ink">
                  <SparkleIcon />
                </span>
                <h2 className="mt-5 text-[28px] leading-tight font-bold tracking-tight text-navy">
                  An assistant for the questions
                  <br className="hidden sm:block" /> that are not worth an appointment
                </h2>
                <p className="mt-4 max-w-md text-[15.5px] leading-relaxed text-muted">
                  Ask why cold water hurts, how to brush properly, or whether something can wait. You
                  get a plain answer and an offer to book if it should be looked at.
                </p>

                <div className="mt-7 rounded-[var(--radius-tile)] border border-hairline bg-powder/50 p-5">
                  <h3 className="text-[13px] font-semibold tracking-wide text-muted uppercase">
                    What it will not do
                  </h3>
                  <ul className="mt-3 space-y-2 text-[14.5px] text-navy">
                    {[
                      'Diagnose you or name a condition as what you have',
                      'Recommend a medication, a dose or a brand',
                      'Read an X-ray, a scan or a photo',
                      'See your records — it has no access to them',
                    ].map((l) => (
                      <li key={l} className="flex gap-2.5">
                        <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                        {l}
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="mt-5 text-[13.5px] leading-relaxed text-muted">
                  It is general dental education, not a diagnosis and not a substitute for
                  professional advice. Ask about swelling, bleeding that will not stop, or trouble
                  breathing and it stops answering and tells you to get emergency care.
                </p>
              </div>

              <AssistantPreview />
            </div>
          </div>
        </Reveal>
      </section>

      {/* ---------- privacy strip ---------- */}
      <section className="mx-auto max-w-6xl px-5 pt-24 sm:px-8 sm:pt-32">
        <Reveal>
          <div className="card grid gap-8 p-8 sm:p-11 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <LogoMark size={44} />
              <h2 className="mt-5 text-[26px] leading-tight font-bold tracking-tight text-navy">
                Your health information stays with your clinic
              </h2>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Reveal delay={0} className="h-full">
                <PrivacyPoint title="Photos stay private">
                  Images you upload are stored in a private folder and shown through links that
                  expire.
                </PrivacyPoint>
              </Reveal>
              <Reveal delay={1} className="h-full">
                <PrivacyPoint title="The assistant never sees your record">
                  No name, date of birth, medical history or appointment is sent to the AI provider.
                </PrivacyPoint>
              </Reveal>
              <Reveal delay={2} className="h-full">
                <PrivacyPoint title="Staff access is logged">
                  Opening a patient record or medical history writes an audit entry — who, and
                  when.
                </PrivacyPoint>
              </Reveal>
              <Reveal delay={3} className="h-full">
                <PrivacyPoint title="Never sold, never used for ads">
                  Your information is used to run the app and support your care. Nothing else.
                </PrivacyPoint>
              </Reveal>
            </div>
            <p className="text-[13.5px] text-muted lg:col-span-2">
              Read the{' '}
              <Link
                href="/privacy"
                className="font-semibold text-aqua-ink underline underline-offset-2 transition-colors hover:text-deep"
              >
                Privacy Policy
              </Link>{' '}
              and the{' '}
              <Link
                href="/terms"
                className="font-semibold text-aqua-ink underline underline-offset-2 transition-colors hover:text-deep"
              >
                Terms of Service
              </Link>
              .
            </p>
          </div>
        </Reveal>
      </section>
    </main>
  );
}

/**
 * A device shot. The PNGs are cut to the device with no shadow, and none is
 * added here — deliberately flat. Do not reintroduce a `drop-shadow`.
 */
function Showcase({
  src,
  alt,
  preload,
  className = '',
}: {
  /** A static import — width and height ride along with it. */
  src: StaticImageData;
  alt: string;
  /** Above-the-fold shots only — Next 16's `preload` (the old `priority`). */
  preload?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Image
        src={src}
        alt={alt}
        preload={preload}
        sizes="(max-width: 1024px) 100vw, 620px"
        className="relative h-auto w-full"
      />
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: string;
  body?: string;
}) {
  return (
    <div className="max-w-2xl">
      <span className="text-[12.5px] font-semibold tracking-wide text-aqua-ink uppercase">
        {eyebrow}
      </span>
      <h2 className="mt-3 text-[26px] leading-tight font-bold tracking-[-0.02em] text-navy sm:text-[36px]">
        {title}
      </h2>
      {body ? <p className="mt-4 text-[16px] leading-relaxed text-muted">{body}</p> : null}
    </div>
  );
}

function PrivacyPoint({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="h-full rounded-[var(--radius-tile)] border border-hairline bg-powder/40 p-5 transition-colors duration-200 hover:border-aqua/40 hover:bg-powder/75">
      <h3 className="text-[14.5px] font-semibold text-navy">{title}</h3>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{children}</p>
    </div>
  );
}

/** Two turns of the assistant thread, including the line it always ends on. */
function AssistantPreview() {
  return (
    <div className="flex flex-col justify-center gap-3">
      <Reveal variant="right" delay={1}>
        <Bubble mine>Why does my tooth hurt when I drink something cold?</Bubble>
      </Reveal>
      <Reveal variant="left" delay={3}>
        <Bubble>
          Cold sensitivity usually comes down to exposed dentine — from worn enamel, a receding gum
          line, or a small area of decay. On its own it is common and not an emergency.
        </Bubble>
      </Reveal>
      <Reveal variant="left" delay={5}>
        <Bubble>Would you like to book an appointment so someone can take a look?</Bubble>
      </Reveal>
      <Reveal delay={6}>
        <p className="mt-2 px-1 text-[12.5px] leading-relaxed text-muted">
          Example only. For educational purposes, not medical advice.
        </p>
      </Reveal>
    </div>
  );
}

function Bubble({ children, mine }: { children: React.ReactNode; mine?: boolean }) {
  return (
    <div
      className={
        mine
          ? 'ml-auto max-w-[85%] rounded-[18px] rounded-br-[6px] bg-powder px-4 py-3 text-[14px] leading-relaxed text-navy'
          : 'mr-auto max-w-[90%] rounded-[18px] rounded-bl-[6px] border border-hairline bg-white px-4 py-3 text-[14px] leading-relaxed text-navy'
      }
    >
      {children}
    </div>
  );
}
