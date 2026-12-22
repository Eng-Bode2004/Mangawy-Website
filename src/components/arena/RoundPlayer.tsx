// One trivia round over the whole screen. The server asks, times and marks;
// this only shows it.
import { Check, Clock3, Flame, Heart, RefreshCw, Share2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { arenaApi, type Help, type Question, type Round } from '@/api/arena';
import { useArenaText } from '@/i18n/arena';
import { useI18n } from '@/i18n/I18nProvider';
import { isolate } from '@/components/chat/Conversation';
import { copyText } from '@/components/chat/GroupInfo';
import { Alert, Spinner, useToast } from '@/components/ui/Feedback';
import { questionText, useArenaError } from './common';

/** 0 (nothing right) to 5 (as good as it gets). */
const grade = (r: Round) => (r.mode === 'SURVIVAL' ? [1, 5, 10, 18, 28].filter((n) => r.correct >= n).length : Math.floor((r.correct / r.total) * 5));
/** These are about the picture, so it is shown large. */
const isPicture = (q: Question) => !!q.imageUrl && (q.kind === 'cover' || q.kind === 'characterName');

/** `onFinished` runs once the last answer is in. */
export function RoundPlayer({ round: first, onClose, onFinished, onAgain, note }: { round: Round; onClose: () => void; onFinished: () => void; onAgain?: () => void; /** Under a duel's result. */ note?: string }) {
  const a = useArenaText();
  const { num } = useI18n();
  const say = useArenaError();
  const toast = useToast();
  const [round, setRound] = useState(first);
  /** Stays on screen while its answer is shown. */
  const [asked, setAsked] = useState<{ q: Question; index: number } | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState<{ why: string; go: () => void } | null>(null);
  const [showResult, setShowResult] = useState(first.finished);
  const box = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  /** How blurred a cover still is, 1 to 0: it only ever gets clearer. */
  const blur = useRef(1);

  const call = useCallback(
    async (load: () => Promise<Round>, then: (r: Round) => void) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setRetry(null);
      try {
        const r = await load();
        setRound(r);
        then(r);
      } catch (e) {
        setRetry({ why: say(e), go: () => void call(load, then) });
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [say],
  );

  const ask = () =>
    void call(
      () => arenaApi.question(round.id),
      (r) => {
        // The last question ran out while the player was away.
        if (r.finished || !r.question) return finish();
        setPicked(null);
        blur.current = 1;
        show(r);
      },
    );
  const show = (r: Round) => {
    setAsked({ q: r.question!, index: r.index });
    setDeadline(Date.now() + (r.msLeft ?? 0));
    setLeft(r.msLeft ?? 0);
  };
  const help = async (kind: Help) => {
    if (busyRef.current || !asked) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const r = await arenaApi.help(round.id, kind);
      setRound(r);
      if (kind === 'swap') blur.current = 1;
      if (r.question) show(r);
    } catch (e) {
      // The question goes on without it.
      toast(say(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const finish = () => {
    setShowResult(true);
    onFinished();
  };
  const marked = asked ? round.answers[asked.index] : undefined;
  const answer = useCallback(
    (choice: number | null) => {
      if (!asked || marked || busyRef.current) return;
      setPicked(choice);
      void call(() => arenaApi.answer(round.id, asked.index, choice), () => undefined);
    },
    [asked, marked, call, round.id],
  );

  // The clock. At zero, the question is handed in unanswered.
  const gone = marked ? [] : round.hidden;
  const running = !!asked && !marked && picked === null && !busy && !retry;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const ms = Math.max(0, deadline - Date.now());
      setLeft(ms);
      if (!ms) answer(null);
    }, 200);
    return () => window.clearInterval(id);
  }, [running, deadline, answer]);

  // Keys 1 to 4 answer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      const i = Number(e.key) - 1;
      if (asked && !marked && i >= 0 && i < asked.q.options.length && !gone.includes(i)) answer(i);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [asked, marked, answer, onClose, gone]);
  // The page behind stays still.
  useEffect(() => {
    const page = document.getElementById('root')!;
    const focused = document.activeElement as HTMLElement | null;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    page.inert = true;
    box.current?.focus();
    return () => {
      document.body.style.overflow = before;
      page.inert = false;
      focused?.focus({ preventScroll: true });
    };
  }, []);

  const total = round.seconds * 1000;
  if (asked && !marked) blur.current = Math.min(blur.current, left / total);
  const survival = round.mode === 'SURVIVAL';
  const title = round.duelId ? a.duel.page : survival ? a.survival.title : round.mode === 'DAILY' ? a.daily.title : a.trivia.title;

  // Outside the page: a glass panel around it would keep it inside itself.
  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} data-testid="round" className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-void outline-none">
      <div className="aurora" aria-hidden="true"><div className="aurora-grid" /></div>
      <header className="relative mx-auto flex w-full max-w-2xl items-center gap-4 px-4 pt-[calc(1rem+env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label={a.round.close} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 text-ink-muted hover:text-ink"><X className="h-5 w-5" /></button>
        {survival ? (
          <div className="flex flex-1 items-center gap-1.5" role="img" aria-label={a.round.lives(num(round.lives ?? 0))} data-testid="lives">
            {[1, 2, 3].map((n) => <Heart key={n} className={`h-6 w-6 transition ${n <= (round.lives ?? 0) ? 'fill-magenta text-magenta' : 'text-white/20'}`} />)}
            <span className="ms-2 font-black">{a.right(num(round.correct))}</span>
          </div>
        ) : <div className="flex flex-1 gap-1.5" aria-hidden="true">
          {Array.from({ length: round.total }, (_, i) => {
            const r = round.answers[i];
            return <span key={i} className={`h-2 flex-1 rounded-full ${r ? (r.correct ? 'bg-mint' : 'bg-magenta') : asked?.index === i ? 'bg-orange' : 'bg-white/10'}`} />;
          })}
        </div>}
        <span className="shrink-0 font-hud text-sm text-ink-muted">{a.round.total(num(round.points))}</span>
      </header>

      <main className="relative mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:py-6">
        {showResult ? (
          <div className="animate-rise text-center" data-testid="round-result">
            <p className="text-7xl">{['🌱', '🌱', '👊', '⭐', '🔥', '🏆'][grade(round)]}</p>
            <h2 className="mt-4 text-3xl font-black">{a.round.great[grade(round)]}</h2>
            <p className="mt-2 text-lg font-bold text-ink-muted">{survival ? a.round.survived(num(round.correct)) : a.round.result(num(round.correct), num(round.total))} · {a.round.total(num(round.points))}</p>
            {!round.duelId && <p className={`mt-4 inline-block rounded-full border px-4 py-1.5 font-extrabold ${round.xp ? 'border-orange/50 bg-orange/10 text-plasma' : 'border-white/10 text-ink-muted'}`}>{round.xp ? a.round.xp(num(round.xp)) : a.round.noXp}</p>}
            {note && <p className="mx-auto mt-4 max-w-sm text-ink-muted">{note}</p>}
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {onAgain && <button type="button" className="btn-ghost" onClick={onAgain}>{a.round.again}</button>}
              <button type="button" className="btn-primary" onClick={onClose} autoFocus>{round.duelId && !note && !first.finished ? a.round.finish : a.round.done}</button>
              {round.mode === 'DAILY' && !round.duelId && <ShareDaily round={round} />}
            </div>
            <Review round={round} onLeave={onClose} />
          </div>
        ) : !asked ? (
          <div className="text-center">
            <p className="text-6xl">{round.duelId ? '⚔️' : survival ? '❤️‍🔥' : round.mode === 'DAILY' ? '📅' : '🧠'}</p>
            <p className="mt-4 text-sm font-bold text-cyan">{title}{round.mode === 'CLASSIC' && round.topic !== 'mixed' && ` · ${a.trivia.topics[round.topic]}`}{round.mode === 'CLASSIC' && !round.duelId && ` · ${a.trivia.levels[round.level]}`}</p>
            <h2 className="mt-1 text-3xl font-black">{a.round.ready}</h2>
            <p className="mx-auto mt-2 max-w-sm text-ink-muted">{survival ? a.round.readySurvival : round.mode === 'DAILY' ? a.round.readyDaily(num(round.total - round.answers.length)) : a.round.readyCopy(num(round.total - round.answers.length), num(round.seconds))}</p>
            {retry && <div className="mx-auto mt-5 max-w-sm text-start"><Alert>{retry.why}</Alert></div>}
            <button type="button" className="btn-primary mt-7 min-w-40" disabled={busy} onClick={ask}>{busy ? <Spinner className="text-void" /> : a.round.start}</button>
          </div>
        ) : (
          <div key={asked.index} className="animate-rise">
            <div className="flex items-center justify-between gap-3 text-sm font-bold text-ink-muted">
              <span>{survival ? a.round.number(num(asked.index + 1)) : a.round.question(num(asked.index + 1), num(round.total))}</span>
              {!marked && <span className={`flex items-center gap-1.5 tabular-nums ${left < 6000 ? 'text-magenta' : ''}`} role="timer"><Clock3 className="h-4 w-4" /> {num(Math.ceil(left / 1000))}</span>}
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
              <div className={`h-full rounded-full transition-[width] duration-200 ease-linear ${left < 6000 ? 'bg-magenta' : 'bg-cyan'}`} style={{ width: `${marked ? 0 : Math.min(100, (left / total) * 100)}%` }} />
            </div>
            <div className={`mt-4 flex items-center sm:mt-6 ${isPicture(asked.q) ? 'flex-col gap-3 text-center sm:gap-4' : 'gap-4 sm:gap-6'}`}>
              {asked.q.imageUrl && (
                <span key={asked.q.imageUrl} className={`shrink-0 overflow-hidden rounded-xl ring-1 ring-white/15 ${isPicture(asked.q) ? 'h-44 w-32 sm:h-72 sm:w-52' : 'h-28 w-20 sm:h-40 sm:w-28'}`}>
                  <img src={asked.q.imageUrl} alt="" draggable={false} className="h-full w-full object-cover transition-[filter] duration-200" style={asked.q.kind === 'cover' && !marked ? { filter: `blur(${(blur.current * 14).toFixed(1)}px)` } : undefined} />
                </span>
              )}
              <h2 className="text-xl font-black leading-snug sm:text-2xl">{questionText(a, asked.q)}</h2>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:mt-6 sm:grid-cols-2 sm:gap-2.5">
              {asked.q.options.map((o, i) => {
                const right = marked && i === marked.answer;
                const wrong = marked && !right && i === (marked.choice ?? picked);
                return (
                  <button
                    key={o}
                    type="button"
                    disabled={!!marked || busy || picked !== null || gone.includes(i)}
                    onClick={() => answer(i)}
                    className={`flex min-h-12 items-center gap-3 rounded-2xl border px-4 py-2.5 text-start sm:min-h-14 font-bold transition ${right ? 'border-mint bg-mint/15 text-mint' : wrong ? 'border-magenta bg-magenta/15 text-magenta' : marked ? 'border-white/10 opacity-50' : gone.includes(i) ? 'border-white/5 opacity-25' : picked === i ? 'border-orange bg-orange/15' : 'border-white/10 bg-white/[0.04] hover:border-cyan/60 hover:bg-cyan/[0.06]'}`}
                  >
                    <span className="min-w-0 flex-1 break-words"><bdi>{o}</bdi></span>
                    {right && <Check className="h-5 w-5 shrink-0" />}
                    {wrong && <X className="h-5 w-5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {round.helps && !marked && !retry && (
              <div className="mt-4 grid grid-cols-3 gap-2" data-testid="helps">
                {(['fifty', 'time', 'swap'] as const).map((h) => (
                  <button key={h} type="button" disabled={busy || picked !== null || !round.helps![h]} onClick={() => void help(h)} title={a.round.helpHints[h]} aria-label={a.round.helpHints[h]} className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-plasma/40 bg-plasma/[0.06] px-2 text-sm font-extrabold text-plasma transition hover:bg-plasma/15 disabled:border-white/10 disabled:bg-transparent disabled:text-ink-dim disabled:line-through">
                    {h === 'time' ? <Clock3 className="h-4 w-4" /> : h === 'swap' ? <RefreshCw className="h-4 w-4" /> : null}{h === 'swap' ? a.round.helps[h] : <bdi>{a.round.helps[h]}</bdi>}
                  </button>
                ))}
              </div>
            )}
            <div className={`flex items-center justify-between gap-3 ${marked || retry || !round.helps ? 'mt-4 min-h-12' : ''}`} aria-live="polite">
              {marked && (
                <>
                  <p className={`font-extrabold ${marked.correct ? 'text-mint' : 'text-magenta'}`}>
                    {marked.correct ? a.round.right : marked.choice === null ? a.round.late : a.round.wrong} {marked.correct && <span className="text-ink-muted">{a.round.points(num(marked.points))}</span>}
                    {marked.correct && round.combo > 1 && <span className="ms-2 inline-flex items-center gap-1 text-orange"><Flame className="h-4 w-4" /> {a.round.combo(num(round.combo))}</span>}
                  </p>
                  {!retry && <button type="button" className="btn-primary" disabled={busy} autoFocus onClick={() => (round.finished ? finish() : ask())}>{round.finished ? a.round.finish : a.round.next}</button>}
                </>
              )}
              {!marked && busy && !round.helps && <Spinner />}
              {retry && (
                <div className="flex w-full flex-wrap items-center gap-3">
                  <div className="flex-1"><Alert>{retry.why}</Alert></div>
                  <button type="button" className="btn-ghost" onClick={retry.go}>{a.round.retry}</button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>,
    document.body,
  );
}

/** Every question of the round with the right answer. */
function Review({ round, onLeave }: { round: Round; onLeave: () => void }) {
  const a = useArenaText();
  if (!round.review?.length) return null;
  return (
    <section className="mt-10 text-start" data-testid="review">
      <h3 className="text-lg font-black">{a.round.review}</h3>
      <ol className="mt-3 space-y-2">
        {round.review.map((q, i) => {
          const m = round.answers[i]!;
          return (
            <li key={i} className="flex gap-3 rounded-2xl border border-white/[0.08] bg-deep/70 p-3">
              {q.imageUrl && <img src={q.imageUrl} alt="" loading="lazy" className="h-20 w-14 shrink-0 rounded-lg object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-ink-muted">{questionText(a, q)}</p>
                <p className="mt-1 flex items-start gap-1.5 font-extrabold text-mint"><Check className="mt-1 h-4 w-4 shrink-0" /><bdi>{q.options[m.answer]}</bdi></p>
                {!m.correct && <p className="flex items-start gap-1.5 text-sm font-bold text-magenta"><X className="mt-0.5 h-4 w-4 shrink-0" />{m.choice === null ? a.round.none : a.round.yours(isolate(q.options[m.choice]!))}</p>}
                {q.animeId && <Link to={`/app/title/${q.animeId}`} onClick={onLeave} className="mt-1 inline-block text-sm font-bold text-cyan hover:underline">{a.round.open}</Link>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Shows how it went without giving any answer away. */
function ShareDaily({ round }: { round: Round }) {
  const a = useArenaText();
  const { num, lang } = useI18n();
  const toast = useToast();
  const date = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en', { day: 'numeric', month: 'long' }).format(new Date());
  const text = `${a.daily.shareText(date, num(round.correct), num(round.total))}\n${round.answers.map((x) => (x.correct ? '🟩' : '🟥')).join('')}\n${location.origin}/app/arena`;
  const share = async () => {
    try {
      if ('share' in navigator) return await navigator.share({ text });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    toast((await copyText(text)) ? a.daily.copied : text);
  };
  return <button type="button" className="btn-ghost" onClick={() => void share()}><Share2 className="h-4 w-4" /> {a.daily.share}</button>;
}
