'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

import { PauseIcon, PlayIcon } from '@/components/icons';

/**
 * The landing page's opening video: a muted 12-second loop of the app, rendered
 * from the real screenshots by `scripts/render-hero-video.py`.
 *
 * It is built to degrade, not to assume:
 *
 *  - The poster is a real `next/image`, preloaded, and it is what paints first
 *    (LCP) — the video fades in over it once a frame is actually playing. With
 *    JavaScript off, or a slow connection, the visitor still gets the page.
 *  - Visitors who ask their OS for reduced motion do not get autoplay; the
 *    poster stays and the play button is theirs to press.
 *  - A pause control is always present. Motion that starts on its own and runs
 *    longer than five seconds needs one (WCAG 2.2.2).
 *  - It stops when scrolled out of view, so a phone is not decoding video under
 *    the fold.
 *  - iOS Low Power Mode and some browsers refuse autoplay. That is not an error
 *    here — the poster stays, and the button reads "Play".
 *  - If neither source loads, the player and its button disappear and the
 *    poster is simply the hero image.
 */
export function HeroVideo({ className = '' }: { className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  // Set only by the visitor (the button, or their motion preference). The
  // scroll-out pause below must never be mistaken for it, or the video would
  // stay frozen after scrolling back.
  const chosenPause = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [showing, setShowing] = useState(false); // a frame has been painted
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = video.current;
    if (!el) return;

    // React sets `muted` as a property after hydration; autoplay policies key
    // on it, so make sure it is in place before the first play().
    el.muted = true;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    chosenPause.current = reduced.matches;

    const onMotionPreference = () => {
      if (reduced.matches) {
        chosenPause.current = true;
        el.pause();
      }
    };
    reduced.addEventListener('change', onMotionPreference);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) {
          // A refused autoplay rejects; the paused state already shows "Play".
          if (!chosenPause.current) el.play().catch(() => {});
        } else {
          el.pause();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      reduced.removeEventListener('change', onMotionPreference);
    };
  }, []);

  const toggle = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused) {
      chosenPause.current = false;
      el.play().catch(() => {});
    } else {
      chosenPause.current = true;
      el.pause();
    }
  };

  return (
    <figure className={`anim-settle group relative ${className}`} style={{ ['--i' as string]: 2 }}>
      <div
        aria-hidden
        className="anim-float pointer-events-none absolute -inset-4 -z-10 rounded-[28px] bg-gradient-to-tr from-aqua/20 via-cyan-glow/20 to-powder/45 opacity-80 blur-2xl"
      />
      <div className="card card-floating relative aspect-video overflow-hidden transition-shadow duration-300 group-hover:shadow-[0_18px_40px_rgba(7,90,146,0.16)]">
        <Image
          src="/video/hero-poster.jpg"
          alt=""
          fill
          preload
          sizes="(max-width: 1024px) 100vw, 640px"
          className="object-cover"
        />

        {failed ? null : (
          <>
            <video
              ref={video}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                showing ? 'opacity-100' : 'opacity-0'
              }`}
              width={1280}
              height={720}
              muted
              loop
              playsInline
              preload="metadata"
              // Decorative duplicate of the copy beside it; the figcaption is
              // the text alternative, so the player is not a tab stop of its own.
              aria-hidden
              tabIndex={-1}
              onPlaying={() => {
                setShowing(true);
                setPlaying(true);
              }}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onError={() => setFailed(true)}
            >
              <source src="/video/hero.mp4" type="video/mp4" />
              {/* Last, so its error means every source has been tried. */}
              <source src="/video/hero.webm" type="video/webm" onError={() => setFailed(true)} />
            </video>

            <button
              type="button"
              onClick={toggle}
              aria-label={playing ? 'Pause video' : 'Play video'}
              className="btn-glass absolute right-3 bottom-3 flex h-10 w-10 items-center justify-center rounded-full transition-all duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqua-ink active:scale-[0.95]"
            >
              {playing ? <PauseIcon width={18} height={18} /> : <PlayIcon width={18} height={18} />}
            </button>
          </>
        )}
      </div>

      <figcaption className="sr-only">
        A twelve-second looping walkthrough of the app: sign in with Apple or Google, pick a real
        appointment time from the practice calendar, then message the clinic, join a video
        consultation and read your aftercare notes.
      </figcaption>
    </figure>
  );
}
