import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Brain, Crown, Gift, Send, Users } from 'lucide-react';
import { ANIME } from '@/data/catalog';
import { sampleRooms, type ChatRoom } from '@/data/community';
import {
  EVENT_TASKS,
  RANK_LEVELS,
  TRIVIA_WIN_AT,
  WEEKLY_CHALLENGES,
  buildTrivia,
  challengeKey,
  challengeProgress,
  currentEvent,
  eventCompleted,
  eventProgress,
  leaderboard,
  levelFor,
  type TriviaQuestion,
} from '@/data/ranking';
import { XP } from '@/data/progress';
import { useI18n } from '@/i18n/I18nProvider';
import { useSession } from '@/lib/session';
import { useProgress } from '@/lib/progress';
import { Avatar } from '@/components/app/Avatar';
import { useToast } from '@/components/ui/Feedback';

export function Community() {
  const { t } = useI18n();
  const [tab, setTab] = useState<'arena' | 'chats'>('arena');
  return (
    <div>
      <p className="hud-label">{t.community.kicker}</p>
      <h1 className="mt-1 font-display text-3xl font-black sm:text-4xl">{t.community.title}</h1>
      <div className="mt-6 inline-flex rounded-2xl border border-edge bg-deep p-1" role="tablist">
        {(['arena', 'chats'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-xl px-5 py-2 text-sm font-extrabold transition ${tab === k ? 'bg-orange text-void' : 'text-ink-muted hover:text-ink'}`}>
            {t.community.tabs[k]}
          </button>
        ))}
      </div>
      <div className="mt-6">{tab === 'arena' ? <Arena /> : <Chats />}</div>
    </div>
  );
}

function Arena() {
  const { t, num, date } = useI18n();
  const toast = useToast();
  const { account } = useSession();
  const { progress, version } = useProgress();
  void version;
  const [weekly, setWeekly] = useState(true);
  const now = new Date(progress.now());
  const xp = progress.xp();
  const lv = levelFor(xp);
  const event = currentEvent(now);
  const weekXp = progress.xpSince(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)).getTime());
  const board = leaderboard(weekly, { name: account?.name.toUpperCase() ?? 'YOU', color: '#FF7A1A', weeklyXp: weekXp, totalXp: xp, avatar: account?.photo });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        {/* Level */}
        <section className="panel-glow p-6">
          <div className="flex items-center gap-4">
            <span className="grid h-16 w-16 place-items-center rounded-2xl text-3xl" style={{ background: `${lv.level.color}22`, boxShadow: `0 0 30px ${lv.level.color}44` }}>{lv.level.emoji}</span>
            <div className="flex-1">
              <p className="hud-label">{t.app.level} {lv.number} / {RANK_LEVELS.length}</p>
              <p className="text-2xl font-black">{t.ranks[lv.level.tier]}</p>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full" style={{ width: `${lv.progress * 100}%`, background: lv.level.color }} />
              </div>
              <p className="mt-1 text-sm text-ink-muted">{lv.next ? t.arena.toNext(num(lv.next.minXp - xp), t.ranks[lv.next.tier]) : t.arena.maxLevel}</p>
            </div>
          </div>
          <p className="mt-4 text-sm text-ink-dim">{t.arena.xpRules(num(XP.episode), num(XP.chapter), num(XP.triviaPerCorrect))}</p>
        </section>

        {/* Weekly challenges */}
        <section className="panel p-6">
          <h2 className="font-display text-xl font-black">{t.arena.weekly}</h2>
          <ul className="mt-4 space-y-3">
            {WEEKLY_CHALLENGES.map((c) => {
              const value = challengeProgress(c, progress, ANIME);
              const key = challengeKey(c, now);
              const claimed = progress.claimed(key);
              const ready = value >= c.target && !claimed;
              return (
                <li key={c.type} className="flex items-center gap-4 rounded-xl border border-edge bg-deep/60 p-3">
                  <div className="flex-1">
                    <p className="font-bold">{t.arena.challenges[c.type](num(c.target))}</p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className={`h-full rounded-full ${claimed ? 'bg-mint' : 'bg-orange'}`} style={{ width: `${(value / c.target) * 100}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-ink-dim">{num(value)} / {num(c.target)} · {t.arena.tracks[c.track]}</p>
                  </div>
                  <button type="button" disabled={!ready} onClick={() => { progress.claim(key, c.xp); toast(t.arena.claimed(num(c.xp))); }} className={ready ? 'btn-primary px-3 py-2 text-xs' : 'btn-ghost px-3 py-2 text-xs'}>
                    {claimed ? t.arena.done : <><Gift className="h-3.5 w-3.5" /> +{num(c.xp)}</>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Seasonal event */}
        <section className="panel relative overflow-hidden p-6">
          <div className="absolute -end-10 -top-10 text-[9rem] opacity-10">{event.badge}</div>
          <p className="hud-label">{t.arena.event}</p>
          <h2 className="mt-1 font-display text-xl font-black">{t.arena.seasons[event.season]} {event.badge}</h2>
          <p className="text-sm text-ink-muted">{date(event.start.getTime())} – {date(event.end.getTime() - 1)}</p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {EVENT_TASKS.map((task) => {
              const v = eventProgress(event, task, progress);
              return (
                <div key={task.type} className="rounded-xl border border-edge bg-deep/60 p-3">
                  <p className="text-sm font-bold">{t.arena.eventTasks[task.type](num(task.target))}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-cyan" style={{ width: `${(v / task.target) * 100}%` }} /></div>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-sm font-bold text-plasma">{eventCompleted(event, progress) ? t.arena.eventDone(event.badge) : t.arena.eventReward(event.badge)}</p>
        </section>

        <Trivia />
      </div>

      {/* Leaderboard */}
      <aside className="panel h-fit p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-xl font-black"><Crown className="h-5 w-5 text-plasma" /> {t.arena.leaderboard}</h2>
        </div>
        <div className="mt-4 inline-flex w-full rounded-xl border border-edge bg-deep p-1">
          {[true, false].map((w) => (
            <button key={String(w)} type="button" onClick={() => setWeekly(w)} className={`flex-1 rounded-lg py-1.5 text-sm font-bold ${weekly === w ? 'bg-white/10 text-ink' : 'text-ink-dim'}`}>{w ? t.arena.thisWeek : t.arena.allTime}</button>
          ))}
        </div>
        <ol className="mt-4 space-y-1.5">
          {board.map((p, i) => (
            <li key={p.name + i} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${p.me ? 'border border-orange/50 bg-orange/10' : ''}`}>
              <span className={`w-6 text-center font-display font-black ${i < 3 ? 'text-plasma' : 'text-ink-dim'}`}>{i + 1}</span>
              {p.avatar ? <img src={p.avatar} alt="" className="h-8 w-8 rounded-full object-cover" /> : <span className="grid h-8 w-8 place-items-center rounded-full text-xs font-black" style={{ background: p.color }}>{p.name[0]}</span>}
              <span className="flex-1 truncate font-bold">{p.me ? `${p.name} (${t.arena.you})` : p.name}</span>
              <span dir="ltr" className="font-hud text-sm text-ink-muted">{num(weekly ? p.weeklyXp : p.totalXp)}</span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}

function Trivia() {
  const { t, num, dir } = useI18n();
  const { progress } = useProgress();
  const [questions, setQuestions] = useState<TriviaQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);
  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const start = () => {
    setQuestions(buildTrivia(ANIME, 5));
    setIndex(0);
    setPicked(null);
    setCorrect(0);
    setFinished(false);
  };

  const q = questions?.[index];
  const prompt = (q: TriviaQuestion) =>
    q.kind === 'studio' ? t.arena.q.studio(q.subject) : q.kind === 'voiceActor' ? t.arena.q.voiceActor(q.subject, q.show ?? '') : q.kind === 'year' ? t.arena.q.year(q.subject) : t.arena.q.characterShow(q.subject);

  const next = () => {
    if (!questions) return;
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setPicked(null);
    } else {
      progress.recordTrivia(correct);
      setFinished(true);
    }
  };

  return (
    <section id="trivia" className="panel p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-black"><Brain className="h-5 w-5 text-cyan" /> {t.arena.trivia}</h2>
          <p className="text-sm text-ink-muted">{t.arena.triviaCopy(num(TRIVIA_WIN_AT))} · {t.arena.best(num(progress.triviaBest()))}</p>
        </div>
        {(!questions || finished) && <button type="button" onClick={start} className="btn-primary">{finished ? t.arena.again : t.arena.play}</button>}
      </div>
      {questions && !finished && q && (
        <div className="mt-5">
          <p className="font-hud text-xs text-ink-dim">{t.arena.questionOf(num(index + 1), num(questions.length))}</p>
          <p className="mt-1 text-lg font-extrabold">{prompt(q)}</p>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {q.options.map((o, i) => {
              const state = picked === null ? '' : i === q.answer ? 'border-mint bg-mint/15 text-mint' : i === picked ? 'border-magenta bg-magenta/15 text-magenta' : 'opacity-50';
              return (
                <button key={o} type="button" disabled={picked !== null} onClick={() => { setPicked(i); if (i === q.answer) setCorrect((c) => c + 1); }} className={`rounded-xl border border-edge px-4 py-3 text-start font-bold transition hover:border-cyan/60 ${state}`}>
                  {o}
                </button>
              );
            })}
          </div>
          {picked !== null && <button type="button" onClick={next} className="btn-ghost mt-4">{index + 1 < questions.length ? t.common.next : t.arena.finish} <Arrow className="h-4 w-4" /></button>}
        </div>
      )}
      {finished && questions && (
        <p className="mt-4 rounded-xl border border-orange/40 bg-orange/10 p-4 font-bold">
          {t.arena.result(num(correct), num(questions.length), num(correct * XP.triviaPerCorrect))} {correct >= TRIVIA_WIN_AT ? `🏆 ${t.arena.win}` : ''}
        </p>
      )}
    </section>
  );
}

function Chats() {
  const { t, ago } = useI18n();
  const { account } = useSession();
  const [rooms, setRooms] = useState<ChatRoom[]>(() => sampleRooms());
  const [active, setActive] = useState(rooms[0].id);
  const [text, setText] = useState('');
  const room = rooms.find((r) => r.id === active)!;
  const end = useRef<HTMLDivElement>(null);
  const me = useMemo(() => ({ name: account?.name ?? 'Me', color: '#FF7A1A', avatar: account?.photo }), [account]);

  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [active, room.messages.length]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setRooms((rs) => rs.map((r) => (r.id === active ? { ...r, messages: [...r.messages, { author: me, text: body, at: Date.now(), mine: true }] } : r)));
    setText('');
  };

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[280px_1fr]">
      <ul className="space-y-2">
        {rooms.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => setActive(r.id)} className={`panel flex w-full items-center gap-3 p-3 text-start transition ${r.id === active ? 'border-orange/60' : 'hover:border-white/20'}`}>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl" style={{ background: `${r.accent}33` }}>{r.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-extrabold">{r.name}</span>
                <span className="block truncate text-sm text-ink-dim">{r.messages.at(-1)?.text}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <section className="panel flex h-[560px] flex-col overflow-hidden">
        <header className="flex items-center gap-3 border-b border-edge p-4">
          <span className="text-2xl">{room.emoji}</span>
          <div>
            <p className="font-extrabold">{room.name}</p>
            <p className="flex items-center gap-1 text-xs text-ink-dim"><Users className="h-3 w-3" /> {t.community.members(room.memberCount.toLocaleString())}</p>
          </div>
        </header>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {room.messages.map((m, i) => (
            <div key={i} className={`flex gap-2.5 ${m.mine ? 'flex-row-reverse' : ''}`}>
              {m.author.avatar ? <img src={m.author.avatar} alt="" className="h-8 w-8 rounded-full object-cover" /> : m.mine && account ? <Avatar account={account} size={32} /> : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-black" style={{ background: m.author.color }}>{m.author.name[0]}</span>}
              <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 ${m.mine ? 'bg-orange text-void' : 'bg-white/[0.06]'}`}>
                {!m.mine && <p className="text-xs font-extrabold" style={{ color: m.author.color === '#495057' ? '#8A93B2' : m.author.color }}>{m.author.name}</p>}
                <p className="font-semibold">{m.text}</p>
                <p className={`mt-0.5 text-[11px] ${m.mine ? 'text-void/70' : 'text-ink-dim'}`}>{ago(m.at)}</p>
              </div>
            </div>
          ))}
          <div ref={end} />
        </div>
        <form onSubmit={send} className="flex gap-2 border-t border-edge p-3">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t.community.placeholder} className="field" aria-label={t.community.placeholder} />
          <button type="submit" className="btn-primary px-4" aria-label={t.community.send}><Send className="h-4 w-4 rtl:-scale-x-100" /></button>
        </form>
        <p className="px-4 pb-3 text-xs text-ink-dim">{t.community.localNote}</p>
      </section>
    </div>
  );
}
