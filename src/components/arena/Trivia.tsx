// The three ways to play trivia alone: the daily challenge, a round of your own, and survival.
import { Brain, CalendarDays, HeartPulse, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { LEVELS, arenaApi, type ArenaMe, type Level, type Mode, type Round, type Topic, type TriviaBoard } from '@/api/arena';
import { useArenaText } from '@/i18n/arena';
import { useI18n } from '@/i18n/I18nProvider';
import { LoadError } from '@/components/shop/common';
import { Spinner, useToast } from '@/components/ui/Feedback';
import { Chips, Medal, TopicChips, useAction, useTimeLeft } from './common';
import { PersonLink } from './PlayerCard';
import { RoundPlayer } from './RoundPlayer';

/** Same numbers as the server, which has the last word. */
const SECONDS: Record<Level, number> = { easy: 25, normal: 20, hard: 12 };
const XP: Record<Level, number> = { easy: 4, normal: 5, hard: 7 };

type Start = (want: { mode?: Mode; topic?: Topic; level?: Level }) => void;

export function TriviaCards({ me, refresh, children }: { me: ArenaMe; refresh: () => Promise<void>; /** Under survival, in the second column. */ children: ReactNode }) {
  const a = useArenaText();
  const toast = useToast();
  const { busy, run } = useAction();
  const [round, setRound] = useState<Round | null>(null);
  const [last, setLast] = useState<Parameters<Start>[0]>({});
  const start: Start = (want) => run(async () => {
    const r = await arenaApi.startTrivia(want);
    // One left unfinished comes back as it was, whatever is chosen now.
    if (r.mode === 'CLASSIC' && (r.topic !== want.topic || r.level !== want.level)) toast(a.trivia.resume);
    setLast(want);
    setRound(r);
  });
  const close = useCallback(() => setRound(null), []);
  const parts = { me, start, busy };
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <Daily {...parts} />
        <Classic {...parts} />
      </div>
      <div className="space-y-6">
        <Survival {...parts} />
        {children}
      </div>
      {round && <RoundPlayer key={round.id} round={round} onClose={close} onFinished={() => void refresh()} onAgain={round.mode === 'DAILY' ? undefined : () => start(last)} />}
    </div>
  );
}

type CardProps = { me: ArenaMe; start: Start; busy: boolean };

function Card({ icon: Icon, tone, title, copy, id, children }: { icon: LucideIcon; tone: string; title: string; copy: string; id: string; children: ReactNode }) {
  return (
    <section className="panel p-5 sm:p-6" data-testid={id}>
      <div className="flex items-start gap-4">
        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border ${tone}`}><Icon className="h-6 w-6" /></span>
        <div className="min-w-0">
          <h2 className="text-xl font-black">{title}</h2>
          <p className="text-sm text-ink-muted">{copy}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
const Closed = () => <p className="mt-5 rounded-xl border border-white/10 bg-void/40 p-4 text-sm text-ink-muted">{useArenaText().trivia.closed}</p>;

function Daily({ me, start, busy }: CardProps) {
  const a = useArenaText();
  const { num } = useI18n();
  const { daily, open, resetsAt } = me.trivia;
  const left = useTimeLeft(resetsAt);
  return (
    <Card id="daily-card" icon={CalendarDays} tone="border-orange/40 bg-orange/10 text-orange" title={a.daily.title} copy={a.daily.copy(num(daily.total))}>
      {daily.finished ? (
        <div className="mt-5 rounded-2xl border border-orange/40 bg-orange/[0.07] p-4 text-center">
          <p className="text-lg font-black">{a.daily.done(num(daily.correct), num(daily.total))}</p>
          <p className="mt-0.5 text-sm text-ink-muted">{a.round.total(num(daily.points))} · {a.daily.next(left)}</p>
          <button type="button" className="btn-ghost mt-3" disabled={busy} onClick={() => start({ mode: 'DAILY' })}>{a.daily.review}</button>
        </div>
      ) : open || daily.started ? (
        <button type="button" className="btn-primary mt-5 w-full" disabled={busy} onClick={() => start({ mode: 'DAILY' })} data-testid="play-daily">{daily.started ? a.daily.resume : a.daily.play}</button>
      ) : <Closed />}
      <Best mode="DAILY" title={a.daily.board} empty={a.daily.empty} version={daily.points + Number(daily.finished)} />
    </Card>
  );
}

function Classic({ me, start, busy }: CardProps) {
  const a = useArenaText();
  const { num } = useI18n();
  const [topic, setTopic] = useState<Topic>('mixed');
  const [level, setLevel] = useState<Level>('normal');
  return (
    <Card id="classic-card" icon={Brain} tone="border-cyan/40 bg-cyan/10 text-cyan" title={a.trivia.title} copy={a.trivia.copy}>
      {me.trivia.open ? (
        <>
          <p className="mt-5 text-sm font-extrabold text-ink-muted">{a.trivia.topic}</p>
          <TopicChips value={topic} onChange={setTopic} />
          <p className="mt-4 text-sm font-extrabold text-ink-muted">{a.trivia.level}</p>
          <Chips options={LEVELS} names={a.trivia.levels} value={level} onChange={setLevel} label={a.trivia.level} />
          <p className="mt-2 text-xs text-ink-muted">{a.trivia.levelNote(num(SECONDS[level]), num(XP[level]))}</p>
          <button type="button" className="btn-primary mt-5 w-full" disabled={busy} onClick={() => start({ mode: 'CLASSIC', topic, level })} data-testid="play-trivia">{a.trivia.play}</button>
          <p className="mt-3 text-center text-sm text-ink-muted">{me.trivia.xpRoundsLeft ? a.trivia.left(num(me.trivia.xpRoundsLeft)) : a.trivia.noneLeft}</p>
        </>
      ) : <Closed />}
    </Card>
  );
}

function Survival({ me, start, busy }: CardProps) {
  const a = useArenaText();
  const { num } = useI18n();
  const { survival, open } = me.trivia;
  return (
    <Card id="survival-card" icon={HeartPulse} tone="border-magenta/40 bg-magenta/10 text-magenta" title={a.survival.title} copy={a.survival.copy}>
      <dl className="mt-5 grid grid-cols-2 gap-2.5">
        {([[a.survival.best, survival.best], [a.survival.week, survival.bestThisWeek]] as const).map(([label, value]) => (
          <div key={label} className="flex flex-col rounded-2xl border border-white/[0.07] bg-void/40 p-3.5">
            <dt className="order-2 text-xs font-bold text-ink-muted">{label}</dt>
            <dd className="text-2xl font-black">{num(value)}</dd>
          </div>
        ))}
      </dl>
      {open ? <button type="button" className="btn-primary mt-4 w-full" disabled={busy} onClick={() => start({ mode: 'SURVIVAL' })} data-testid="play-survival">{a.survival.play}</button> : <Closed />}
      <Best mode="SURVIVAL" title={a.survival.board} empty={a.survival.empty} version={survival.bestThisWeek} />
    </Card>
  );
}

/** The best players at this. Asks again when `version` (my own result) changes. */
function Best({ mode, title, empty, version }: { mode: 'DAILY' | 'SURVIVAL'; title: string; empty: string; version: number }) {
  const a = useArenaText();
  const { num } = useI18n();
  const [board, setBoard] = useState<TriviaBoard | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => arenaApi.triviaBoard(mode).then((b) => { setBoard(b); setFailed(false); }, () => setFailed(true)), [mode]);
  useEffect(() => void load(), [load, version]);
  return (
    <div className="mt-6 border-t border-white/[0.07] pt-4" data-testid={`best-${mode.toLowerCase()}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-extrabold">{title}</h3>
        {!!board?.players && mode === 'DAILY' && <span className="text-xs text-ink-muted">{a.daily.players(num(board.players))}</span>}
      </div>
      {!board ? (failed ? <LoadError retry={load} /> : <div className="grid h-16 place-items-center"><Spinner /></div>)
      : board.items.length ? (
        <ol className="mt-2 space-y-0.5">
          {board.items.map((p) => (
            <li key={p.id} className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 ${p.me ? 'bg-orange/10' : ''}`}>
              <Medal rank={p.rank} className="w-7 text-sm" />
              <PersonLink person={p} size={28} me={p.me} />
              <span className="shrink-0 text-sm font-extrabold">{a.right(num(p.correct))}</span>
            </li>
          ))}
        </ol>
      ) : <p className="mt-1.5 text-sm text-ink-muted">{empty}</p>}
    </div>
  );
}
