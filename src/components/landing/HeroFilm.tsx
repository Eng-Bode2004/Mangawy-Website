import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import type { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowLeft, ArrowRight, BookOpen, Download, Play, ShoppingBag, Sparkles, Swords, Trophy } from 'lucide-react';
import film from '@/data/film.json';
import { useAppRelease } from '@/hooks/useAppRelease';
import { useFrameSequence } from '@/hooks/useFrameSequence';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useI18n } from '@/i18n/I18nProvider';
import { scrollToY } from '@/lib/smoothScroll';
import { BootScreen } from './BootScreen';

const FRAMES = film.frames;
const frameUrl = (i: number) => `/scenes/frame-${String(i + 1).padStart(4, '0')}.webp`;
const CHAPTER_ICONS = [BookOpen, Play, Sparkles, Trophy, ShoppingBag];

/** Pixels of scroll the pinned film uses: shorter on phones. */
function filmDistance() {
  const w = window.innerWidth;
  if (w < 640) return 2800;
  if (w < 1024) return 4600;
  return 7000;
}

export function HeroFilm() {
  const { t, dir, num } = useI18n();
  const reduced = useReducedMotion();
  const appRelease = useAppRelease();
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const [booted, setBooted] = useState(false);
  const [distance] = useState(filmDistance);
  const onCreate = useCallback((tr: ScrollTrigger) => {
    trigger.current = tr;
  }, []);

  const { ready, loadProgress, progress } = useFrameSequence({
    containerRef: section,
    canvasRef: canvas,
    frameCount: FRAMES,
    frameUrl,
    scrollDistance: distance,
    disabled: reduced,
    onCreate,
  });

  const chapters = t.film.chapters;
  const chapterIndex = Math.min(chapters.length - 1, Math.floor(progress * chapters.length * 0.999));
  const chapter = chapters[chapterIndex];
  const ChapterIcon = CHAPTER_ICONS[chapterIndex];
  const frame = Math.round(progress * (FRAMES - 1));
  const pad = (n: number) => String(n).padStart(2, '0');
  const timecode = `00:${pad(Math.floor(frame / film.fps))}:${pad(frame % film.fps)}`;
  const xp = Math.round(progress * 1000);

  // Title lands once PRESS START is hit.
  useEffect(() => {
    const el = section.current;
    if (!el || reduced) return;
    const ctx = gsap.context(() => {
      const lines = el.querySelectorAll('[data-line]');
      const fade = el.querySelectorAll('[data-fade]');
      if (!booted) {
        gsap.set(lines, { yPercent: 115, rotateX: -40, opacity: 0 });
        gsap.set(fade, { autoAlpha: 0, y: 24, filter: 'blur(10px)' });
        return;
      }
      gsap
        .timeline({ defaults: { ease: 'expo.out' }, delay: 0.5 })
        .to(lines, { yPercent: 0, rotateX: 0, opacity: 1, duration: 1.3, stagger: 0.12 })
        .to(fade, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.9, stagger: 0.07 }, 0.35);
    }, el);
    return () => ctx.revert();
  }, [booted, reduced]);

  // Pointer parallax, as CSS variables.
  useEffect(() => {
    const el = section.current;
    if (!el || reduced) return;
    const state = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      gsap.to(state, {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: (e.clientY / window.innerHeight) * 2 - 1,
        duration: 1.1,
        ease: 'power3.out',
        overwrite: true,
        onUpdate: () => {
          el.style.setProperty('--px', state.x.toFixed(4));
          el.style.setProperty('--py', state.y.toFixed(4));
        },
      });
    };
    el.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      el.removeEventListener('pointermove', onMove);
      gsap.killTweensOf(state);
    };
  }, [reduced]);

  // Overlays follow the pin's exact scroll range.
  useEffect(() => {
    const tr = trigger.current;
    const el = section.current;
    if (!ready || !tr || !el || reduced) return;
    const q = (s: string) => el.querySelectorAll(s);
    gsap.set(q('[data-card], [data-hud]'), { autoAlpha: 0 });
    gsap.set(q('[data-letterbox]'), { scaleY: 0 });
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { start: () => tr.start, end: () => tr.end, scrub: 0.6, invalidateOnRefresh: true },
    });
    tl.fromTo(q('[data-frame]'), { scale: 1.14, filter: 'blur(12px) saturate(0.6)' }, { scale: 1, filter: 'blur(0px) saturate(1.05)', duration: 0.22, ease: 'power2.out' }, 0)
      .to(q('[data-grade]'), { opacity: 0.35, duration: 0.2 }, 0.06)
      .to(q('[data-copy]'), { autoAlpha: 0, y: -90, scale: 0.95, duration: 0.25 }, 0.02)
      .to(q('[data-chips]'), { autoAlpha: 0, y: -140, duration: 0.25 }, 0.02)
      .to(q('[data-hint]'), { autoAlpha: 0, duration: 0.08 }, 0)
      .to(q('[data-letterbox]'), { scaleY: 1, duration: 0.12, ease: 'power2.out' }, 0.06)
      .to(q('[data-letterbox]'), { scaleY: 0, duration: 0.08, ease: 'power2.in' }, 0.92)
      .to(q('[data-card], [data-hud]'), { autoAlpha: 1, duration: 0.14 }, 0.14)
      .to(q('[data-card], [data-hud]'), { autoAlpha: 0, duration: 0.06 }, 0.94)
      .to(q('[data-outro]'), { autoAlpha: 1, y: 0, duration: 0.06 }, 0.94);
    return () => {
      tl.scrollTrigger?.kill();
      tl.kill();
    };
  }, [ready, reduced]);

  // Each new chapter card animates in.
  useEffect(() => {
    const el = section.current?.querySelector('[data-card]');
    if (!el || !ready || reduced) return;
    const ctx = gsap.context(() => {
      gsap.fromTo('[data-card-line]', { autoAlpha: 0, y: 22, filter: 'blur(8px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.6, stagger: 0.06, ease: 'power3.out' });
    }, el);
    return () => ctx.revert();
  }, [chapterIndex, ready, reduced]);

  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <section ref={section} id="film" className="relative h-screen w-full overflow-hidden bg-void" aria-label={t.film.label}>
      {reduced ? (
        <video className="absolute inset-0 h-full w-full object-cover" src="/media/hero.mp4" poster="/media/hero-poster.webp" autoPlay muted loop playsInline aria-hidden="true" />
      ) : (
        <div data-frame className="absolute inset-0 will-change-transform">
          <div className="h-full w-full" style={{ transform: 'scale(1.06) translate3d(calc(var(--px,0) * -16px), calc(var(--py,0) * -11px), 0)' }}>
            <canvas ref={canvas} className="h-full w-full" aria-hidden="true" />
          </div>
        </div>
      )}

      {/* Colour grade: pulls the footage toward Mangawy's orange/cyan and keeps the copy readable */}
      <div data-grade aria-hidden="true" className="absolute inset-0 rtl:-scale-x-100">
        <div className="absolute inset-0 bg-[linear-gradient(100deg,rgba(5,6,10,.95)_0%,rgba(5,6,10,.75)_38%,rgba(5,6,10,.2)_70%,rgba(5,6,10,.5)_100%)]" />
      </div>
      <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,6,10,.85)_0%,transparent_20%,transparent_70%,rgba(5,6,10,.95)_100%)]" />
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_30%,rgba(255,122,26,.18),transparent_55%)] mix-blend-screen" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 scanlines opacity-40" />

      {/* HUD frame */}
      <div aria-hidden="true" className="brackets pointer-events-none absolute inset-3 rounded-[1.5rem] border border-white/[0.07] sm:inset-5" />

      {/* Letterbox bars while the film plays */}
      {!reduced && (
        <>
          <div data-letterbox aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-[7vh] origin-top bg-black" />
          <div data-letterbox aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-[7vh] origin-bottom bg-black" />
        </>
      )}

      {/* Floating game cards (large screens) */}
      <div data-chips aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 hidden lg:block">
        <div className="absolute end-[7%] top-[22%]" style={{ transform: 'translate3d(calc(var(--px,0) * 30px), calc(var(--py,0) * 22px), 0)' }}>
          <div data-fade className="w-60 animate-float rounded-2xl border border-white/10 bg-panel/70 p-4 backdrop-blur-xl">
            <div className="flex items-center justify-between font-hud text-[10px] uppercase tracking-[0.2em]">
              <span className="text-ink-muted">{t.film.chipLevel}</span>
              <span className="text-plasma">⚔️ LV 4</span>
            </div>
            <div className="mt-2 font-display text-xl font-bold">{t.film.chipRank}</div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-plasma to-orange" />
            </div>
            <div dir="ltr" className="mt-1.5 text-end font-hud text-[10px] text-ink-dim">
              680 / 1000 XP
            </div>
          </div>
        </div>
        <div className="absolute end-[24%] top-[52%]" style={{ transform: 'translate3d(calc(var(--px,0) * -48px), calc(var(--py,0) * -32px), 0)' }}>
          <div data-fade className="animate-float rounded-2xl border border-mint/30 bg-panel/80 px-4 py-3 backdrop-blur-xl" style={{ animationDelay: '-2s' }}>
            <p className="font-hud text-[10px] uppercase tracking-[0.2em] text-mint">{t.film.chipQuest}</p>
            <p className="mt-1 text-sm font-bold">{t.film.chipQuestText}</p>
          </div>
        </div>
        <div className="absolute end-[5%] top-[64%]" style={{ transform: 'translate3d(calc(var(--px,0) * 64px), calc(var(--py,0) * 44px), 0)' }}>
          <div data-fade className="flex w-56 animate-float items-center gap-3 rounded-2xl border border-orange/30 bg-panel/80 p-3 backdrop-blur-xl" style={{ animationDelay: '-4s' }}>
            <img src="/art/item_akatsuki.png" alt="" className="h-12 w-12 rounded-xl bg-white/5 object-contain" />
            <div>
              <p className="font-hud text-[10px] uppercase tracking-[0.2em] text-orange">{t.film.chipDrop}</p>
              <p className="text-sm font-bold">{t.film.chipDropText}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Hero copy */}
      <div className="relative z-10 mx-auto flex h-full max-w-7xl items-center px-5 pb-16 pt-20 sm:px-10 sm:pb-28 sm:pt-24 [perspective:1400px]">
        <div data-copy className="max-w-2xl" style={{ transform: 'rotateY(calc(var(--px,0) * 3deg)) rotateX(calc(var(--py,0) * -2deg))' }}>
          <div data-fade>
            {appRelease ? (
              <a href="#app" data-testid="app-pill" className="inline-flex items-center gap-2 rounded-full border border-mint/40 bg-mint/10 px-3.5 py-1.5 text-xs font-bold text-mint transition hover:bg-mint/20 sm:text-sm">
                <span className="h-1.5 w-1.5 animate-blink rounded-full bg-mint" />
                {t.appCta.nowTitle}
                <Download className="h-3.5 w-3.5" />
              </a>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan/30 bg-cyan/[0.07] px-3.5 py-1.5 font-hud text-[11px] uppercase tracking-[0.24em] text-cyan">
                <Swords className="h-3.5 w-3.5" />
                {t.film.badge}
              </span>
            )}
          </div>
          <h1 className="mt-4 font-display font-black leading-[1.02] sm:mt-6 [perspective:1000px]" style={{ fontSize: 'clamp(2.2rem, 6.6vw, 5.2rem)' }}>
            <span className="line-mask">
              <span data-line className="block origin-bottom">
                {t.film.line1}
              </span>
            </span>
            <span className="line-mask">
              <span data-line className="block origin-bottom text-gradient">
                {t.film.line2}
              </span>
            </span>
          </h1>
          <p data-fade className="mt-4 max-w-xl text-base leading-relaxed text-ink-muted sm:mt-6 sm:text-lg">
            {t.film.copy}
          </p>
          <div data-fade className="mt-6 flex flex-col gap-3 sm:mt-9 sm:flex-row">
            <Link to="/signup" className="btn-primary px-6 py-3.5 text-sm sm:px-7 sm:py-4 sm:text-base">
              {t.film.ctaPrimary}
              <Arrow className="h-4 w-4" />
            </Link>
            <button type="button" onClick={() => scrollToY(window.scrollY + distance * 0.3)} className="btn-ghost px-6 py-3.5 text-sm sm:px-7 sm:py-4 sm:text-base">
              <Play className="h-4 w-4 fill-current" />
              {t.film.ctaSecondary}
            </button>
          </div>
          <ul data-fade className="mt-6 flex flex-wrap gap-x-5 gap-y-2 sm:mt-8 sm:gap-x-6">
            {t.film.trust.map((item) => (
              <li key={item} className="flex items-center gap-2 font-hud text-xs uppercase tracking-[0.16em] text-ink-muted">
                <span className="h-1 w-1 rounded-full bg-mint" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Chapter card: changes as the film plays */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[9vh] z-10 flex justify-end px-4 sm:px-10">
        <div data-card className="panel pointer-events-auto w-full max-w-sm p-4 sm:p-6" style={reduced ? { opacity: 1 } : undefined}>
          <div key={chapterIndex}>
            <div data-card-line className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-orange/15 text-orange">
                <ChapterIcon className="h-4 w-4" />
              </span>
              <span className="hud-label">
                {t.film.stage} {pad(chapterIndex + 1)} — {chapter.label}
              </span>
            </div>
            <h2 data-card-line className="mt-3 font-display text-2xl font-bold">
              {chapter.title}
            </h2>
            <p data-card-line className="mt-2 text-[15px] leading-relaxed text-ink-muted">
              {chapter.copy}
            </p>
            <div data-card-line className="mt-5 flex gap-2">
              {chapters.map((c, i) => (
                <span key={c.label} className={`h-[3px] flex-1 rounded-full transition-all duration-700 ${i === chapterIndex ? 'bg-gradient-to-r from-plasma to-orange' : i < chapterIndex ? 'bg-orange/40' : 'bg-white/10'}`} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Game HUD */}
      {!reduced && (
        <div data-hud aria-hidden="true" dir="ltr" className="pointer-events-none absolute bottom-[calc(7vh+1rem)] left-6 z-10 hidden items-center gap-5 font-hud text-[11px] uppercase tracking-[0.2em] text-ink-muted sm:flex sm:left-10">
          <span className="flex items-center gap-1.5 text-orange">
            <span className="h-1.5 w-1.5 animate-blink rounded-full bg-orange" />
            P1
          </span>
          <span>
            STAGE {pad(chapterIndex + 1)}/{pad(chapters.length)}
          </span>
          <span className="text-cyan-200">TC {timecode}</span>
          <span className="text-plasma">+{num(xp)} XP</span>
        </div>
      )}

      {/* End of the film: hand-off to the next section */}
      <div data-outro className="pointer-events-none invisible absolute inset-x-0 bottom-[12vh] z-10 flex translate-y-6 justify-center px-6 text-center">
        <p className="font-display text-2xl font-black tracking-[0.2em] text-gradient sm:text-4xl">{t.film.outro}</p>
      </div>

      {/* Scrub rail */}
      <div className="absolute inset-x-0 bottom-0 z-10 h-[3px] bg-white/[0.06]">
        <span className="block h-full origin-left bg-gradient-to-r from-cyan via-plasma to-orange shadow-[0_0_18px_rgba(255,122,26,.8)] rtl:origin-right" style={{ transform: `scaleX(${progress})` }} />
      </div>

      {/* Scroll hint */}
      <div data-hint className="absolute inset-x-0 bottom-8 z-10 hidden justify-center sm:flex">
        <div className="flex flex-col items-center gap-2">
          <span className="font-hud text-[10px] uppercase tracking-[0.32em] text-ink-muted">{t.film.scrollHint}</span>
          <span className="flex h-9 w-5 justify-center rounded-full border border-white/20 py-1.5">
            <span className="h-1.5 w-1 animate-scroll-hint rounded-full bg-orange" />
          </span>
        </div>
      </div>

      {!booted && <BootScreen progress={reduced ? 1 : loadProgress} ready={ready} onDone={() => setBooted(true)} />}
    </section>
  );
}
