import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { useI18n } from '@/i18n/I18nProvider';
import { ART } from '@/data/catalog';
import { lockScroll } from '@/lib/smoothScroll';

const STEPS = ['CORE.INIT', 'FONT.SYNC', 'GFX.CACHE', 'AUTH.LINK', 'LIB.INDEX', 'SHOP.NET'] as const;

/**
 * Game-style boot screen (the mobile app's "MGW-OS" splash). It tracks the
 * film's preload, then waits for PRESS START; the click also counts as the
 * user gesture browsers want before playing anything.
 */
export function BootScreen({ progress, ready, onDone }: { progress: number; ready: boolean; onDone: () => void }) {
  const { t, dir } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const [minTimePassed, setMinTimePassed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const shown = Math.min(progress, minTimePassed ? 1 : 0.92);
  const canStart = ready && minTimePassed;
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

  useEffect(() => {
    lockScroll(true);
    const id = window.setTimeout(() => setMinTimePassed(true), 1700);
    return () => {
      window.clearTimeout(id);
      lockScroll(false);
    };
  }, []);

  const start = () => {
    if (!canStart || leaving) return;
    setLeaving(true);
    const el = root.current;
    if (!el) return onDone();
    gsap
      .timeline({ onComplete: onDone })
      .to(el.querySelectorAll('[data-boot-ui]'), { autoAlpha: 0, scale: 1.08, filter: 'blur(8px)', duration: 0.45, ease: 'power2.in' })
      .to(el.querySelector('[data-flash]'), { opacity: 1, duration: 0.08 }, '-=0.1')
      .to(el.querySelector('[data-flash]'), { opacity: 0, duration: 0.35 })
      .to(el.querySelectorAll('[data-shutter]'), { scaleY: 0, duration: 1.1, ease: 'expo.inOut' }, '-=0.3');
  };

  useEffect(() => {
    if (!canStart) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        start();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Portal: the pinned film section gets a transform from GSAP, which would
  // trap a fixed overlay under the site header.
  return createPortal(
    // Once ready, a tap anywhere starts (phones have no Enter key and the button is small).
    <div ref={root} className={`fixed inset-0 z-[60] ${canStart ? 'cursor-pointer' : ''}`} role="dialog" aria-label={t.boot.label} onClick={canStart ? start : undefined}>
      {/* Shutters that part when the game starts */}
      <div data-shutter className="absolute inset-x-0 top-0 h-1/2 origin-top bg-void" />
      <div data-shutter className="absolute inset-x-0 bottom-0 h-1/2 origin-bottom bg-void" />
      <div data-flash className="pointer-events-none absolute inset-0 bg-white opacity-0" />

      <div data-boot-ui className="absolute inset-0 overflow-hidden">
        <div className="absolute inset-x-[-50%] bottom-0 h-[45%] grid-floor opacity-60" />
        <div className="pointer-events-none absolute inset-0 scanlines opacity-60" />
        <div className="pointer-events-none absolute left-1/2 top-[38%] h-[60vmin] w-[60vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange/10 blur-[90px]" />

        <div dir="ltr" className="absolute inset-x-5 top-5 flex items-center justify-between font-hud text-xs tracking-[0.28em] text-ink-dim sm:inset-x-8">
          <span>MGW-OS v1.0</span>
          <span className="flex items-center gap-2 text-cyan">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan" />
            ONLINE
          </span>
        </div>

        <div className="relative flex h-full flex-col items-center justify-center px-6 text-center">
          <div className="relative">
            <div className="absolute -inset-3 animate-pulse rounded-[2rem] border border-orange/30" />
            <img src={ART.logo} alt="" className="h-24 w-24 rounded-[1.6rem] shadow-neon sm:h-28 sm:w-28" />
          </div>
          <h1 className="relative mt-8 font-display text-4xl font-black tracking-[0.18em] text-gradient sm:text-6xl">
            MANGAWY
            <span aria-hidden="true" className="absolute inset-0 animate-glitch text-cyan/60 mix-blend-screen">
              MANGAWY
            </span>
          </h1>
          <p className="mt-3 max-w-md text-base text-ink-muted">{t.boot.tagline}</p>

          <div dir="ltr" className="mt-10 w-full max-w-md text-start font-hud text-[12px] tracking-[0.14em]">
            {STEPS.map((code, i) => {
              const at = (i + 1) / STEPS.length;
              const done = shown >= at - 0.001;
              const active = !done && shown >= i / STEPS.length;
              return (
                <div key={code} className={`flex items-center gap-3 py-0.5 ${done || active ? 'text-ink-muted' : 'text-ink-dim/50'}`}>
                  <span className="w-24 text-cyan/80">{code}</span>
                  <span dir={dir} className="flex-1 truncate">
                    {t.boot.steps[i]}
                  </span>
                  <span className={done ? 'text-mint' : active ? 'animate-blink text-plasma' : ''}>{done ? 'OK' : active ? '...' : ''}</span>
                </div>
              );
            })}
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan via-plasma to-orange shadow-[0_0_14px_rgba(255,122,26,.8)] transition-[width] duration-300"
                style={{ width: `${Math.round(shown * 100)}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-ink-dim">
              <span>{t.boot.loading}</span>
              <span>{Math.round(shown * 100)}%</span>
            </div>
          </div>

          <div className="mt-10 h-16">
            {canStart && (
              <button type="button" onClick={(e) => { e.stopPropagation(); start(); }} className="group relative animate-rise font-display text-xl font-black tracking-[0.35em] text-ink sm:text-2xl">
                <span className="animate-blink group-hover:animate-none">{t.boot.start}</span>
                <span className="mt-2 block font-hud text-[11px] font-normal tracking-[0.3em] text-ink-dim">{touch ? t.boot.startHintTouch : t.boot.startHint}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
