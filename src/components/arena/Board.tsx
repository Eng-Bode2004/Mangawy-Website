import { Crown, Swords } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { arenaApi, type Board, type RankedPlayer, type Span } from '@/api/arena';
import { levelFor } from '@/data/ranking';
import { useArenaText } from '@/i18n/arena';
import { useI18n } from '@/i18n/I18nProvider';
import { useArena } from '@/lib/arena';
import { PersonIcon, Switch } from '@/components/chat/parts';
import { LoadError } from '@/components/shop/common';
import { Empty, Spinner } from '@/components/ui/Feedback';
import { useAction, useTimeLeft } from './common';

const MEDALS = ['🥇', '🥈', '🥉'];

export function Leaderboard() {
  const a = useArenaText();
  const { me, refresh } = useArena();
  const { busy, run } = useAction();
  const [span, setSpan] = useState<Span>('week');
  const [group, setGroup] = useState<'everyone' | 'groups'>('everyone');
  const [board, setBoard] = useState<Board | null>(null);
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState(0);
  // My own row moves as soon as I earn something.
  const xp = me?.xp;
  const reload = useCallback(() => setAsked((n) => n + 1), []);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    arenaApi.board(span, group).then((b) => alive && setBoard(b), () => alive && setFailed(true));
    return () => void (alive = false);
  }, [span, group, asked, xp]);
  const choose = (s: Span, g: typeof group) => {
    setBoard(null);
    setSpan(s);
    setGroup(g);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <section className="panel p-4 sm:p-6">
        <div className="grid grid-cols-3 rounded-2xl border border-edge bg-deep p-1">
          {(['week', 'season', 'all'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={span === s} onClick={() => choose(s, group)} className={`rounded-xl px-2 py-2 text-sm font-extrabold transition ${span === s ? 'bg-orange text-void' : 'text-ink-muted hover:text-ink'}`}>{a.board.spans[s]}</button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {(['everyone', 'groups'] as const).map((g) => (
            <button key={g} type="button" aria-pressed={group === g} onClick={() => choose(span, g)} className={`chip ${group === g ? 'chip-on' : ''}`}>{a.board[g]}</button>
          ))}
          {board?.endsAt && <Ends at={board.endsAt} />}
        </div>
        {!board ? (
          failed ? <div className="mt-4"><LoadError retry={reload} /></div> : <div className="grid h-60 place-items-center"><Spinner className="h-7 w-7" /></div>
        ) : board.items.length ? (
          <ol className="mt-4 space-y-1" data-testid="board">
            {board.items.map((p) => <PlayerRow key={p.id} player={p} />)}
            {board.me && !board.items.some((p) => p.me) && <><li aria-hidden="true" className="py-1 text-center text-ink-dim">⋯</li><PlayerRow player={board.me} /></>}
          </ol>
        ) : (
          <div className="mt-4"><Empty icon={<Crown />} {...a.board[group === 'groups' ? 'emptyGroups' : 'empty']} /></div>
        )}
      </section>

      <div className="space-y-6">
        {!!board?.champions.length && (
          <section className="panel p-5">
            <h2 className="font-black">{a.board.champions}</h2>
            <ol className="mt-3 space-y-2.5">
              {board.champions.map((c) => <li key={c.rank} className="flex items-center gap-3"><span className="text-xl">{MEDALS[c.rank - 1]}</span><span dir="auto" className="min-w-0 flex-1 truncate font-bold ltr:text-left rtl:text-right">{c.name}</span><Xp n={c.xp} /></li>)}
            </ol>
          </section>
        )}
        {me && (
          <section className="panel px-5 py-2">
            <Switch checked={me.hidden} disabled={busy} label={a.board.hide} hint={a.board.hideHint} onChange={(v) => run(async () => { await arenaApi.setHidden(v); await refresh(); reload(); })} />
          </section>
        )}
      </div>
    </div>
  );
}

function Ends({ at }: { at: string }) {
  const a = useArenaText();
  return <p className="ms-auto text-xs font-bold text-ink-muted">{a.board.ends(useTimeLeft(at))}</p>;
}
function Xp({ n }: { n: number }) {
  const { num } = useI18n();
  return <span dir="ltr" className="shrink-0 font-hud text-sm tabular-nums text-ink-muted">{num(n)} XP</span>;
}

function PlayerRow({ player: p }: { player: RankedPlayer }) {
  const a = useArenaText();
  const { t, num } = useI18n();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const { level } = levelFor(p.totalXp);
  return (
    <li className={`flex items-center gap-3 rounded-2xl px-2 py-2 sm:px-3 ${p.me ? 'border border-orange/50 bg-orange/10' : p.rank <= 3 ? 'bg-white/[0.04]' : ''}`}>
      <span className="w-8 shrink-0 text-center font-display font-black text-ink-muted">{MEDALS[p.rank - 1] ? <span className="text-xl" aria-label={num(p.rank)}>{MEDALS[p.rank - 1]}</span> : num(p.rank)}</span>
      <PersonIcon person={p} size={38} online={p.online} />
      <span className="min-w-0 flex-1">
        <span dir="auto" className="block truncate font-bold ltr:text-left rtl:text-right">{p.name}</span>
        <span className="block truncate text-xs text-ink-muted">{level.emoji} {t.ranks[level.tier]}</span>
      </span>
      <Xp n={p.xp} />
      {p.me ? <span className="w-10 shrink-0 text-center text-sm font-extrabold text-plasma">{a.board.you}</span> : (
        <button type="button" disabled={busy} aria-label={`${a.duel.challenge}: ${p.name}`} title={a.duel.challenge} onClick={() => run(async () => navigate(`/app/arena/duel/${(await arenaApi.challenge(p.id)).id}`))} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 text-ink-muted transition hover:border-magenta/60 hover:text-magenta disabled:opacity-50">
          <Swords className="h-4 w-4" />
        </button>
      )}
    </li>
  );
}
