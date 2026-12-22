// The welcome tour, told like a visual novel: one character per feature.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BarChart3, BookOpen, Compass, MapPin, MessagesSquare, Package, PartyPopper, Play, ShoppingBag, Sparkles, Store, Trophy, Tv, UserRound, type LucideIcon } from 'lucide-react';
import { useNav } from '@/components/app/AppShell';
import { LangToggle } from '@/components/ui/LangToggle';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useI18n } from '@/i18n/I18nProvider';
import { useTourText, type FanStep, type ShopStep } from '@/i18n/tour';
import type { TourKind } from '@/lib/tour';
import { Character, CREW, CREW_COLOR, type CrewId, type Mood } from './Crew';

interface Step {
  who: CrewId;
  icon: LucideIcon;
  mood?: Mood;
  /** Menu entries this part is about. */
  menu?: string[];
}

const FAN: [FanStep, Step][] = [
  ['welcome', { who: 'mawy', icon: Sparkles }],
  ['watch', { who: 'ren', icon: Tv, mood: 'wink', menu: ['/app/series', '/app/movies'] }],
  ['discover', { who: 'kai', icon: Compass, menu: ['/app/discover'] }],
  ['manga', { who: 'yumi', icon: BookOpen, menu: ['/app/manga'] }],
  ['community', { who: 'hana', icon: MessagesSquare, mood: 'happy', menu: ['/app/community'] }],
  ['arena', { who: 'ryu', icon: Trophy, menu: ['/app/arena'] }],
  ['shops', { who: 'sora', icon: ShoppingBag, mood: 'wink', menu: ['/app/shops', '/app/orders'] }],
  ['you', { who: 'toki', icon: UserRound, menu: ['/app/history', '/app/profile'] }],
  ['start', { who: 'mawy', icon: PartyPopper, mood: 'happy' }],
];
const SHOP: [ShopStep, Step][] = [
  ['welcome', { who: 'mawy', icon: Sparkles }],
  ['open', { who: 'sora', icon: Store }],
  ['items', { who: 'sora', icon: ShoppingBag, mood: 'wink' }],
  ['orders', { who: 'toki', icon: Package }],
  ['sales', { who: 'ryu', icon: BarChart3 }],
  ['start', { who: 'mawy', icon: PartyPopper, mood: 'happy' }],
];

/** Types `text` out. Changing the text starts over; `finish` shows all of it. */
function useTyping(text: string, instant: boolean) {
  const [state, setState] = useState({ text, shown: 0 });
  const shown = instant ? text.length : state.text === text ? state.shown : 0;
  const done = shown >= text.length;
  useEffect(() => {
    if (done) return;
    const t = window.setTimeout(() => setState({ text, shown: shown + 1 }), /[.!?…؟،,:]/.test(text[shown - 1] ?? '') ? 130 : 22);
    return () => window.clearTimeout(t);
  }, [text, shown, done]);
  return { shown, done, finish: () => setState({ text, shown: text.length }) };
}

export default function Tour({ kind, name, onDone }: { kind: TourKind; name: string; onDone: () => void }) {
  const { dir } = useI18n();
  const x = useTourText();
  const nav = useNav();
  const navigate = useNavigate();
  const calm = useReducedMotion();
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const steps: [string, Step][] = kind === 'fan' ? FAN : SHOP;
  const [id, step] = steps[at]!;
  const scene = kind === 'fan' ? x.fan[id as FanStep] : x.shop[id as ShopStep];
  const said = scene.say(name);
  const { shown, done, finish } = useTyping(said, calm);
  const last = at === steps.length - 1;
  const color = CREW_COLOR[step.who];
  const Icon = step.icon;
  const [Prev, Next] = dir === 'rtl' ? [ArrowRight, ArrowLeft] : [ArrowLeft, ArrowRight];
  const menu = step.menu?.map((to) => nav.find((n) => n.to === to)).filter((n) => n !== undefined);

  const move = useCallback((by: number) => setAt((n) => Math.min(steps.length - 1, Math.max(0, n + by))), [steps.length]);
  const go = (to: string) => {
    onDone();
    navigate(to);
  };

  // The page behind neither scrolls nor takes the keyboard.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const root = document.getElementById('root');
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    root?.setAttribute('inert', '');
    return () => {
      document.documentElement.style.overflow = overflow;
      root?.removeAttribute('inert');
      before?.focus?.();
    };
  }, []);
  useEffect(() => nextRef.current?.focus({ preventScroll: true }), [at]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDone();
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') move((e.key === 'ArrowRight') === (dir === 'ltr') ? 1 : -1);
      else if (e.key === 'Tab') {
        const all = [...(box.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])];
        const edge = e.shiftKey ? all[0] : all.at(-1);
        if (document.activeElement !== edge && box.current?.contains(document.activeElement)) return;
        e.preventDefault();
        (e.shiftKey ? all.at(-1) : all[0])?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dir, move, onDone]);

  const picks: { to: string; icon: LucideIcon; text: string }[] =
    kind === 'fan'
      ? [
          { to: '/app/series', icon: Play, text: x.picks.watch },
          { to: '/app/arena', icon: Trophy, text: x.picks.play },
          { to: '/app/community', icon: MessagesSquare, text: x.picks.talk },
        ]
      : [
          { to: '/merchant', icon: Store, text: x.picks.shop },
          { to: '/app', icon: Compass, text: x.picks.browse },
        ];

  return createPortal(
    <div
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label={x.label}
      data-testid="tour"
      className="fixed inset-0 z-[70] flex animate-[tour-in_.4s_ease-out_both] flex-col overflow-hidden bg-void"
      style={{ '--c': color } as CSSProperties}
      onTouchStart={(e) => (swipe.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY })}
      onTouchEnd={(e) => {
        const from = swipe.current;
        swipe.current = null;
        if (!from) return;
        const dx = e.changedTouches[0]!.clientX - from.x;
        if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(e.changedTouches[0]!.clientY - from.y)) return;
        move(dx < 0 === (dir === 'ltr') ? 1 : -1);
      }}
    >
      <div className="tour-back" aria-hidden="true">
        <div className="tour-lines" />
        <div className="tour-dots" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center gap-3 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:px-8 sm:pt-6">
        <div className="flex flex-1 gap-1 sm:gap-1.5">
          {steps.map(([s], i) => (
            <button key={s} type="button" onClick={() => setAt(i)} aria-label={x.goTo(i + 1, steps.length)} aria-current={i === at ? 'step' : undefined} className="group h-8 flex-1">
              <span className={`block h-1.5 rounded-full transition-all duration-500 group-hover:bg-white/50 ${i <= at ? 'bg-[var(--c)] shadow-[0_0_12px_var(--c)]' : 'bg-white/15'}`} />
            </button>
          ))}
        </div>
        <LangToggle />
        <button type="button" onClick={onDone} data-testid="tour-skip" className="rounded-xl border border-edge bg-white/[0.03] px-3 py-2 text-sm font-bold text-ink-muted transition hover:border-white/40 hover:text-ink">
          {x.skip}
        </button>
      </header>

      <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-8 sm:pb-6">
        {/* The stage */}
        <div className={`flex min-h-0 flex-1 flex-col ${last ? '' : 'md:flex-row-reverse md:items-stretch md:gap-8'}`}>
          <section key={`card-${at}`} className={`relative shrink-0 pt-2 sm:pt-6 ${last ? 'text-center' : 'md:flex md:w-[52%] md:shrink md:flex-col md:justify-center'}`}>
            <div className={`flex items-center gap-3 ${last ? 'justify-center' : ''}`}>
              <span className="tour-pop grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[var(--c)] bg-white/[0.06] text-[var(--c)] shadow-[0_0_24px_-4px_var(--c)] sm:h-14 sm:w-14">
                <Icon className="h-5 w-5 sm:h-7 sm:w-7" />
              </span>
              <h2 className="tour-pop font-display text-xl font-black leading-tight sm:text-4xl" style={{ animationDelay: '60ms' }}>{scene.title}</h2>
            </div>
            {scene.points && (
              <ul className="mt-3 space-y-1.5 sm:mt-6 sm:space-y-3">
                {scene.points.map((p, i) => (
                  <li key={p} className="tour-pop flex items-center gap-3 rounded-xl border border-white/10 bg-void/50 px-3 py-2 text-[13px] font-bold leading-snug backdrop-blur-md sm:rounded-2xl sm:px-4 sm:py-3.5 sm:text-base" style={{ animationDelay: `${160 + i * 130}ms` }}>
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--c)] font-hud text-xs font-black text-void">{i + 1}</span>
                    {p}
                  </li>
                ))}
              </ul>
            )}
            {!!menu?.length && (
              <p className="tour-pop mt-2.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted sm:mt-5 sm:text-sm" style={{ animationDelay: '560ms' }}>
                <MapPin className="h-4 w-4 text-[var(--c)]" /> {x.inMenu}
                {menu.map((n) => (
                  <span key={n.to} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 font-bold text-ink">
                    <n.icon className="h-3.5 w-3.5" /> {n.label}
                  </span>
                ))}
              </p>
            )}
          </section>

          {last ? (
            <div className="flex min-h-0 flex-1 items-end justify-center px-7 sm:px-14" data-testid="tour-crew">
              {/* Everyone; on phones the outer ones stand behind. */}
              {CREW.map((c, i) => (
                <div key={c} className="tour-join relative -mx-[3.2vw] h-full max-h-[210px] min-w-0 flex-1 sm:-mx-3 sm:max-h-[290px]" style={{ animationDelay: `${i * 70}ms`, zIndex: i % 2 ? 1 : 2 }}>
                  <Character id={c} mood={i % 3 === 0 ? 'happy' : i % 3 === 1 ? 'wink' : 'smile'} className={`absolute bottom-0 left-1/2 h-auto w-[150%] max-w-none -translate-x-1/2 ${i % 2 ? 'mb-[20%]' : ''}`} />
                </div>
              ))}
            </div>
          ) : (
            <div className="relative min-h-0 flex-1" key={`${step.who}-${kind}`}>
              <div className="tour-enter absolute inset-0 flex items-end justify-center">
                <Character id={step.who} mood={step.mood} talking={!done} className="crew-idle h-full max-h-[620px] w-full" />
              </div>
            </div>
          )}
        </div>

        {/* What they say */}
        <section className="relative z-10 -mt-3 shrink-0 rounded-2xl border border-white/15 bg-[#0b0e1a]/90 p-4 pt-6 shadow-panel backdrop-blur-xl sm:-mt-10 sm:rounded-3xl sm:p-7 sm:pt-9" onClick={finish}>
          <div className="absolute -top-4 start-4 flex items-baseline gap-2 rounded-xl bg-[var(--c)] px-3.5 py-1 text-void shadow-[0_0_24px_-4px_var(--c)] sm:-top-5 sm:start-7 sm:px-5 sm:py-1.5">
            <strong className="font-display text-sm font-black sm:text-lg">{x.crew[step.who].name}</strong>
            <span className="text-[11px] font-bold opacity-75 sm:text-sm">{x.crew[step.who].role}</span>
          </div>
          <p className="sr-only" aria-live="polite">{said}</p>
          {/* The rest of the sentence is there but clear, so the box keeps its size. */}
          <p className="min-h-[3.25rem] text-[15px] font-semibold leading-relaxed sm:min-h-[4rem] sm:text-xl sm:leading-relaxed" aria-hidden="true" data-testid="tour-said">
            {said.slice(0, shown)}
            <span className="text-transparent">{said.slice(shown)}</span>
          </p>
          {last && (
            <div className="mt-3">
              <p className="mb-2 text-sm text-ink-muted">{x.where}</p>
              <div className="grid gap-2 sm:flex sm:flex-wrap">
                {picks.map((p) => (
                  <button key={p.to} type="button" onClick={() => go(p.to)} className="chip justify-center px-4 py-2.5 text-ink">
                    <p.icon className="h-4 w-4 text-[var(--c)]" /> {p.text}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="mt-3 flex items-center justify-between gap-3 sm:mt-4">
            <button type="button" onClick={() => move(-1)} disabled={at === 0} className={`btn-ghost px-4 py-2.5 sm:px-5 ${at === 0 ? 'invisible' : ''}`}>
              <Prev className="h-4 w-4" /> {x.back}
            </button>
            <button ref={nextRef} type="button" onClick={() => (last ? onDone() : move(1))} data-testid="tour-next" className="btn-primary px-6 py-2.5 sm:px-8 sm:py-3">
              {last ? x.finish : x.next} <Next className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>
    </div>,
    document.body,
  );
}
