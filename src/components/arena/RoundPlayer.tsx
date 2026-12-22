// One trivia round over the whole screen. The server asks, times and marks;
// this only shows it.
import { Check, Clock3, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { arenaApi, type Question, type Round } from '@/api/arena';
import { useArenaText } from '@/i18n/arena';
import { useI18n } from '@/i18n/I18nProvider';
import { isolate } from '@/components/chat/Conversation';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { useArenaError } from './common';

/** `onFinished` runs once the last answer is in. */
export function RoundPlayer({ round: first, onClose, onFinished, onAgain, note }: { round: Round; onClose: () => void; onFinished: () => void; onAgain?: () => void; /** Under a duel's result. */ note?: string }) {
  const a = useArenaText();
  const { num } = useI18n();
  const say = useArenaError();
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
        setAsked({ q: r.question, index: r.index });
        setDeadline(Date.now() + (r.msLeft ?? 0));
        setLeft(r.msLeft ?? 0);
      },
    );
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

  // Keys 1–4 answer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      const i = Number(e.key) - 1;
      if (asked && !marked && i >= 0 && i < asked.q.options.length) answer(i);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [asked, marked, answer, onClose]);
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
  const prompt = (q: Question) => {
    const s = isolate(q.subject);
    return q.kind === 'voiceActor' ? a.round.q.voiceActor(s, isolate(q.show ?? '')) : a.round.q[q.kind](s);
  };

  // Outside the page: a glass panel around it would keep it inside itself.
  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={round.duelId ? a.duel.page : a.trivia.title} data-testid="round" className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-void outline-none">
      <div className="aurora" aria-hidden="true"><div className="aurora-grid" /></div>
      <header className="relative mx-auto flex w-full max-w-2xl items-center gap-4 px-4 pt-[calc(1rem+env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label={a.round.close} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 text-ink-muted hover:text-ink"><X className="h-5 w-5" /></button>
        <div className="flex flex-1 gap-1.5" aria-hidden="true">
          {Array.from({ length: round.total }, (_, i) => {
            const r = round.answers[i];
            return <span key={i} className={`h-2 flex-1 rounded-full ${r ? (r.correct ? 'bg-mint' : 'bg-magenta') : asked?.index === i ? 'bg-orange' : 'bg-white/10'}`} />;
          })}
        </div>
        <span className="shrink-0 font-hud text-sm text-ink-muted">{a.round.total(num(round.points))}</span>
      </header>

      <main className="relative mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {showResult ? (
          <div className="animate-rise text-center" data-testid="round-result">
            <p className="text-7xl">{['🌱', '🌱', '👊', '⭐', '🔥', '🏆'][round.correct]}</p>
            <h2 className="mt-4 text-3xl font-black">{a.round.great[round.correct]}</h2>
            <p className="mt-2 text-lg font-bold text-ink-muted">{a.round.result(num(round.correct), num(round.total))} · {a.round.total(num(round.points))}</p>
            {!round.duelId && <p className={`mt-4 inline-block rounded-full border px-4 py-1.5 font-extrabold ${round.xp ? 'border-orange/50 bg-orange/10 text-plasma' : 'border-white/10 text-ink-muted'}`}>{round.xp ? a.round.xp(num(round.xp)) : a.round.noXp}</p>}
            {note && <p className="mx-auto mt-4 max-w-sm text-ink-muted">{note}</p>}
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {onAgain && <button type="button" className="btn-ghost" onClick={onAgain}>{a.round.again}</button>}
              <button type="button" className="btn-primary" onClick={onClose} autoFocus>{round.duelId && !note ? a.round.finish : a.round.done}</button>
            </div>
          </div>
        ) : !asked ? (
          <div className="text-center">
            <p className="text-6xl">{round.duelId ? '⚔️' : '🧠'}</p>
            <h2 className="mt-4 text-3xl font-black">{a.round.ready}</h2>
            <p className="mx-auto mt-2 max-w-sm text-ink-muted">{a.round.readyCopy(num(round.total - round.answers.length), num(round.seconds))}</p>
            {retry && <div className="mx-auto mt-5 max-w-sm text-start"><Alert>{retry.why}</Alert></div>}
            <button type="button" className="btn-primary mt-7 min-w-40" disabled={busy} onClick={ask}>{busy ? <Spinner className="text-void" /> : a.round.start}</button>
          </div>
        ) : (
          <div key={asked.index} className="animate-rise">
            <div className="flex items-center justify-between gap-3 text-sm font-bold text-ink-muted">
              <span>{a.round.question(num(asked.index + 1), num(round.total))}</span>
              {!marked && <span className={`flex items-center gap-1.5 tabular-nums ${left < 6000 ? 'text-magenta' : ''}`} role="timer"><Clock3 className="h-4 w-4" /> {num(Math.ceil(left / 1000))}</span>}
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
              <div className={`h-full rounded-full transition-[width] duration-200 ease-linear ${left < 6000 ? 'bg-magenta' : 'bg-cyan'}`} style={{ width: `${marked ? 0 : (left / total) * 100}%` }} />
            </div>
            <div className="mt-6 flex items-center gap-4 sm:gap-6">
              {asked.q.imageUrl && <img src={asked.q.imageUrl} alt="" className="h-28 w-20 shrink-0 rounded-xl object-cover ring-1 ring-white/15 sm:h-40 sm:w-28" />}
              <h2 className="text-xl font-black leading-snug sm:text-2xl">{prompt(asked.q)}</h2>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {asked.q.options.map((o, i) => {
                const right = marked && i === marked.answer;
                const wrong = marked && !right && i === (marked.choice ?? picked);
                return (
                  <button
                    key={o}
                    type="button"
                    disabled={!!marked || busy || picked !== null}
                    onClick={() => answer(i)}
                    className={`flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-3 text-start font-bold transition ${right ? 'border-mint bg-mint/15 text-mint' : wrong ? 'border-magenta bg-magenta/15 text-magenta' : marked ? 'border-white/10 opacity-50' : picked === i ? 'border-orange bg-orange/15' : 'border-white/10 bg-white/[0.04] hover:border-cyan/60 hover:bg-cyan/[0.06]'}`}
                  >
                    <span className="min-w-0 flex-1 break-words"><bdi>{o}</bdi></span>
                    {right && <Check className="h-5 w-5 shrink-0" />}
                    {wrong && <X className="h-5 w-5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <div className="mt-6 flex min-h-12 items-center justify-between gap-3" aria-live="polite">
              {marked && (
                <>
                  <p className={`font-extrabold ${marked.correct ? 'text-mint' : 'text-magenta'}`}>
                    {marked.correct ? a.round.right : marked.choice === null ? a.round.late : a.round.wrong} {marked.correct && <span className="text-ink-muted">{a.round.points(num(marked.points))}</span>}
                  </p>
                  {!retry && <button type="button" className="btn-primary" disabled={busy} autoFocus onClick={() => (round.finished ? finish() : ask())}>{round.finished ? a.round.finish : a.round.next}</button>}
                </>
              )}
              {!marked && busy && <Spinner />}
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
