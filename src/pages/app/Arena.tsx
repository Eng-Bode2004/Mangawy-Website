// The Arena: everything here comes from the server's records of what people
// watched and played. Nobody and nothing is made up.
import { Clock3, Copy, Flame, Share2, Swords, Zap } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { arenaApi, type ArenaMe, type Duel, type Round } from '@/api/arena';
import { isGone } from '@/api/community';
import { LiveError, live } from '@/api/live';
import { RANK_LEVELS, levelFor } from '@/data/ranking';
import { useArenaText } from '@/i18n/arena';
import { useI18n } from '@/i18n/I18nProvider';
import { duelLink, useArena, useArenaEvents } from '@/lib/arena';
import { Leaderboard } from '@/components/arena/Board';
import { useAction, useTimeLeft } from '@/components/arena/common';
import { Badges } from '@/components/arena/Badges';
import { DuelCenter, DuelTag } from '@/components/arena/Duels';
import { PlayerDialog } from '@/components/arena/PlayerCard';
import { Quests, readyCount } from '@/components/arena/Quests';
import { RoundPlayer } from '@/components/arena/RoundPlayer';
import { TriviaCards } from '@/components/arena/Trivia';
import { isolate } from '@/components/chat/Conversation';
import { copyText } from '@/components/chat/GroupInfo';
import { PersonIcon } from '@/components/chat/parts';
import { LoadError, NeedsAccount } from '@/components/shop/common';
import { Empty, PageLoader, useToast } from '@/components/ui/Feedback';

const TABS = ['play', 'quests', 'ranking', 'badges'] as const;

export function ArenaPage() {
  const { t } = useI18n();
  return (
    <div>
      <h1 className="font-display text-3xl font-black sm:text-4xl">{t.community.title}</h1>
      <div className="mt-6"><NeedsAccount><Arena /></NeedsAccount></div>
    </div>
  );
}

function Arena() {
  const a = useArenaText();
  const { num } = useI18n();
  const { me, failed, refresh } = useArena();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((x) => x === params.get('tab')) ?? 'play';
  if (!me) return failed ? <LoadError retry={refresh} /> : <PageLoader />;
  const badge = { play: me.duelsWaiting, quests: readyCount(me), ranking: 0, badges: 0 };
  return (
    <>
      <Hero me={me} />
      <div className="sticky top-[65px] z-20 -mx-4 mt-6 bg-void/70 px-4 py-2 backdrop-blur-xl sm:mx-0 sm:rounded-2xl sm:px-0 lg:top-2">
        <div className="grid grid-cols-4 rounded-2xl border border-edge bg-deep p-1" role="tablist">
          {TABS.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setParams(k === 'play' ? {} : { tab: k }, { replace: true })} className={`flex items-center justify-center gap-1.5 rounded-xl px-1 py-2.5 text-sm font-extrabold transition ${tab === k ? 'bg-orange text-void' : 'text-ink-muted hover:text-ink'}`}>
              {a.tabs[k]}
              {badge[k] > 0 && <span className={`grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-black leading-none ${tab === k ? 'bg-void text-orange' : 'bg-orange text-void'}`}>{num(badge[k])}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4" role="tabpanel">
        {tab === 'play' && <TriviaCards me={me} refresh={refresh}><DuelCenter /></TriviaCards>}
        {tab === 'quests' && <Quests me={me} refresh={refresh} />}
        {tab === 'ranking' && <Leaderboard />}
        {tab === 'badges' && <Badges me={me} refresh={refresh} />}
      </div>
    </>
  );
}

function Hero({ me }: { me: ArenaMe }) {
  const a = useArenaText();
  const { t, num } = useI18n();
  const lv = levelFor(me.xp);
  const { streak } = me;
  const stats: [ReactNode, string, string, string?][] = [
    [<Zap className="h-4 w-4 text-plasma" />, `${num(me.weekXp)} XP`, a.hero.week],
    [<Flame className={`h-4 w-4 ${streak.current ? 'text-orange' : 'text-ink-dim'}`} />, num(streak.current), a.hero.streak, streak.today ? a.hero.streakToday : streak.current ? a.hero.streakRisk : a.hero.streakNone],
    [<Swords className="h-4 w-4 text-magenta" />, num(me.stats.duels.won), a.hero.duels],
  ];
  return (
    <section className="panel-glow p-5 sm:p-6" data-testid="arena-hero">
      <div className="flex items-center gap-4 sm:gap-6">
        <span className="relative grid h-20 w-20 shrink-0 place-items-center rounded-full text-4xl sm:h-24 sm:w-24" style={{ background: `conic-gradient(${lv.level.color} ${lv.progress * 360}deg, rgba(255,255,255,.1) 0)` }}>
          <span className="absolute inset-[5px] grid place-items-center rounded-full bg-deep">{lv.level.emoji}</span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink-muted">{t.app.level} {num(lv.number)} / {num(RANK_LEVELS.length)}</p>
          <p className="text-2xl font-black sm:text-3xl">{t.ranks[lv.level.tier]}</p>
          <p className="mt-1 text-sm text-ink-muted"><span dir="ltr" className="font-extrabold text-ink">{num(me.xp)} XP</span> · {lv.next ? a.hero.toNext(num(lv.next.minXp - me.xp), t.ranks[lv.next.tier]) : a.hero.max}</p>
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
        {stats.map(([icon, value, label, note]) => (
          <div key={label} className="flex flex-col rounded-2xl border border-white/[0.07] bg-void/40 p-3 sm:p-4">
            <dt className="order-2 text-xs font-bold text-ink-muted">{label}</dt>
            <dd className="flex items-center gap-1.5 text-lg font-black sm:text-xl">{icon}<span dir="ltr">{value}</span></dd>
            {note && <dd className="order-3 mt-0.5 text-[11px] leading-snug text-ink-dim">{note}</dd>}
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-ink-muted">{a.how(num(me.rules.episode), num(me.rules.movie), num(me.rules.triviaCorrect), num(me.rules.duelWin))}</p>
    </section>
  );
}

// ── One duel ────────────────────────────────────────────────────────────

export function DuelPage() {
  return <NeedsAccount><DuelView /></NeedsAccount>;
}

function DuelView() {
  const { duelId = '' } = useParams();
  const a = useArenaText();
  const { refresh } = useArena();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [duel, setDuel] = useState<Duel | null>(null);
  const [status, setStatus] = useState<'loading' | 'ok' | 'gone' | 'failed'>('loading');
  const [round, setRound] = useState<Round | null>(null);

  const load = useCallback(
    () => arenaApi.duel(duelId).then(
      (d) => { setDuel(d); setStatus('ok'); },
      // 400: the link itself is cut off or mistyped.
      (e) => setStatus((s) => (isGone(e) || (e instanceof LiveError && e.status === 400) ? 'gone' : s === 'ok' ? s : 'failed')),
    ),
    [duelId],
  );
  useEffect(() => {
    setDuel(null);
    setRound(null);
    setStatus('loading');
    void load();
  }, [load]);
  useArenaEvents(useCallback((e) => void ((!e || e.duelId === duelId || e.duelId === null) && load()), [duelId, load]));
  const close = useCallback(() => setRound(null), []);

  const back = <Link to="/app/arena" className="btn-ghost">{a.duel.back}</Link>;
  if (status === 'gone') return <Empty icon={<Swords />} {...a.duel.gone} action={back} />;
  if (status === 'failed') return <LoadError retry={load} />;
  if (!duel) return <PageLoader />;

  const play = () => run(async () => setRound(await arenaApi.play(duel.id)));
  const running = duel.state === 'OPEN' || duel.state === 'ACTIVE';
  const decline = () => run(async () => { await arenaApi.decline(duel.id); void refresh(); navigate('/app/arena'); });
  const invited = duel.kind === 'DIRECT' && !duel.createdByMe && duel.myTurn && !duel.started;

  return (
    <div className="mx-auto max-w-xl">
      <section className="panel-glow p-5 text-center sm:p-8" data-testid="duel">
        <p className="text-sm font-bold text-cyan">{a.duel.page}</p>
        {duel.topic !== 'mixed' && <p className="mt-1 text-sm text-ink-muted">{a.duel.topic(a.trivia.topics[duel.topic])}</p>}
        {!duel.joined ? (
          <>
            <div className="mt-5 flex justify-center"><PersonIcon person={duel.other} size={88} /></div>
            <h1 className="mt-4 text-2xl font-black">{a.duel.invited(isolate(duel.other?.name ?? a.duel.deleted))}</h1>
            <p className="mx-auto mt-2 max-w-sm text-ink-muted">{a.duel.invitedCopy}</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {back}
              <button type="button" className="btn-primary" disabled={busy} onClick={() => run(async () => { setDuel(await arenaApi.accept(duel.id)); void refresh(); })}>{a.duel.accept}</button>
            </div>
          </>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-start gap-2">
              <Side name={a.duel.you} person={live.me ? { id: live.me.user.id, name: live.me.profile?.displayName || live.me.user.username, username: live.me.user.username } : null} score={duel.me} played={!!duel.me} won={duel.outcome === 'won'} />
              <span className="mt-6 font-display text-xl font-black text-magenta">VS</span>
              <Side name={duel.other?.name ?? (duel.state === 'OPEN' || duel.state === 'EXPIRED' ? a.duel.anyone : a.duel.deleted)} person={duel.other} online={duel.otherOnline} score={duel.them} played={duel.theyPlayed} won={duel.outcome === 'lost'} />
            </div>
            <div className="mt-6" data-testid="duel-status">
              {duel.outcome ? (
                <>
                  <h1 className={`text-3xl font-black ${duel.outcome === 'won' ? 'text-mint' : duel.outcome === 'lost' ? 'text-magenta' : 'text-cyan'}`}>{duel.outcome === 'won' && '🏆 '}{a.duel[duel.outcome]}</h1>
                  <DuelXp xp={duel.xp} />
                </>
              ) : <DuelTag duel={duel} />}
              {running && <Ends at={duel.expiresAt} />}
              <p className="mx-auto mt-3 max-w-sm text-sm text-ink-muted">
                {duel.state === 'EXPIRED' ? a.duel.expiredCopy : duel.state === 'CANCELLED' ? a.duel.cancelledCopy : !running ? '' : duel.kind === 'LINK' && duel.state === 'OPEN' ? a.duel.linkCopy : !duel.myTurn ? a.duel.waitCopy : duel.state === 'OPEN' ? a.duel.openCopy : a.duel.hiddenScore}
              </p>
            </div>
            {duel.kind === 'LINK' && duel.state === 'OPEN' && <ShareLink id={duel.id} />}
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {back}
              {running && !duel.started && <button type="button" className="btn-ghost" disabled={busy} onClick={decline}>{invited ? a.duel.decline : a.duel.cancel}</button>}
              {duel.myTurn && <button type="button" className="btn-primary" disabled={busy} onClick={play}>{duel.started ? a.duel.resume : a.duel.play}</button>}
              {duel.state === 'FINISHED' && duel.me && <button type="button" className="btn-ghost" disabled={busy} onClick={play}>{a.daily.review}</button>}
              {!running && duel.other && <button type="button" className="btn-primary" disabled={busy} onClick={() => run(async () => navigate(`/app/arena/duel/${(await arenaApi.challenge(duel.other!.id, duel.topic)).id}`))}>{a.duel.again}</button>}
            </div>
          </>
        )}
      </section>
      {round && <RoundPlayer key={round.id} round={round} note={duel.theyPlayed || duel.state === 'FINISHED' ? undefined : a.duel.hiddenScore} onClose={() => { close(); void load(); }} onFinished={() => { void load(); void refresh(); }} />}
    </div>
  );
}

function Side({ name, person, score, played, won, online }: { name: string; person: Duel['other']; score: Duel['me']; played: boolean; won: boolean; online?: boolean }) {
  const a = useArenaText();
  const { num } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-w-0 flex-col items-center">
      <button type="button" disabled={!person} onClick={() => setOpen(true)} aria-label={person ? a.player.open(person.name) : undefined} className={`rounded-full p-1 ${won ? 'bg-gradient-to-br from-plasma to-orange' : 'bg-white/10 enabled:hover:bg-white/25'}`}><PersonIcon person={person} size={72} online={online} /></button>
      {open && person && <PlayerDialog person={person} onClose={() => setOpen(false)} />}
      <span className="mt-2 line-clamp-2 max-w-full break-words font-extrabold"><bdi>{name}</bdi></span>
      {score ? <><span className="mt-1 text-lg font-black">{a.duel.points(num(score.points))}</span><span className="text-xs text-ink-muted">{a.duel.right(num(score.correct))}</span></>
        : <span className={`mt-1 text-sm font-bold ${played ? 'text-mint' : 'text-ink-muted'}`}>{person ? (played ? a.duel.played : a.duel.notPlayed) : ''}</span>}
    </div>
  );
}
function DuelXp({ xp }: { xp: number }) {
  const a = useArenaText();
  const { num } = useI18n();
  return <p className="mt-2 font-extrabold text-plasma">{xp ? a.round.xp(num(xp)) : <span className="text-ink-muted">{a.round.noXp}</span>}</p>;
}
function Ends({ at }: { at: string }) {
  const a = useArenaText();
  return <p className="mt-3 flex items-center justify-center gap-1.5 text-sm font-bold text-ink-muted"><Clock3 className="h-4 w-4" /> {a.duel.ends(useTimeLeft(at))}</p>;
}

function ShareLink({ id }: { id: string }) {
  const a = useArenaText();
  const toast = useToast();
  const link = duelLink(id);
  const copy = async () => toast((await copyText(link)) ? a.duel.copied : link);
  const share = async () => {
    try {
      await navigator.share({ text: a.duel.shareText, url: link });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') void copy();
    }
  };
  return (
    <div className="mt-5">
      <p dir="ltr" className="truncate rounded-xl bg-void/60 px-3 py-2.5 text-sm text-cyan-200" data-testid="duel-link">{link}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button type="button" className="chip" onClick={() => void copy()}><Copy className="h-4 w-4" /> {a.duel.copyLink}</button>
        {'share' in navigator && <button type="button" className="chip" onClick={() => void share()}><Share2 className="h-4 w-4" /> {a.duel.share}</button>}
      </div>
    </div>
  );
}
