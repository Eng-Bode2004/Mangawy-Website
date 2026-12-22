// A player as others see them: level, badges, records, and how you did against them.
import { Swords } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { arenaApi, type PlayerCard as Card, type Topic } from '@/api/arena';
import type { Person } from '@/api/community';
import { levelFor } from '@/data/ranking';
import { useArenaText } from '@/i18n/arena';
import { useI18n } from '@/i18n/I18nProvider';
import { isolate } from '@/components/chat/Conversation';
import { Dialog, PersonIcon } from '@/components/chat/parts';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { TopicChips, badgeName, useAction, useArenaError } from './common';

/** A name in a list; opens the player's card. */
export function PersonLink({ person, size, me, online, badge, under }: { person: Person; size: number; me?: boolean; online?: boolean; badge?: string | null; under?: ReactNode }) {
  const a = useArenaText();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={a.player.open(person.name)} className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-xl text-start">
        <PersonIcon person={person} size={size} online={online} />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5 font-bold">
            <bdi className="truncate decoration-white/40 underline-offset-4 group-hover:underline">{person.name}</bdi>
            {badge && <span aria-hidden="true" className="shrink-0">{badge}</span>}
            {me && <span className="shrink-0 text-sm font-extrabold text-plasma">{a.board.you}</span>}
          </span>
          {under && <span className="block truncate text-xs text-ink-muted">{under}</span>}
        </span>
      </button>
      {open && <PlayerDialog person={person} onClose={() => setOpen(false)} />}
    </>
  );
}

export function PlayerDialog({ person, onClose }: { person: Person; onClose: () => void }) {
  const a = useArenaText();
  const say = useArenaError();
  const [card, setCard] = useState<Card | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    arenaApi.player(person.id).then((c) => alive && setCard(c), (e) => alive && setError(say(e)));
    return () => void (alive = false);
  }, [person.id, say]);
  // Outside the page: a glass panel around it would keep it inside itself.
  return createPortal(
    <Dialog title={a.player.title} onClose={onClose}>
      {card ? <Details card={card} /> : error ? <Alert>{error}</Alert> : <div className="grid h-60 place-items-center"><Spinner className="h-7 w-7" /></div>}
    </Dialog>,
    document.body,
  );
}

function Details({ card: c }: { card: Card }) {
  const a = useArenaText();
  const { t, num } = useI18n();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [topic, setTopic] = useState<Topic>('mixed');
  const lv = levelFor(c.xp);
  const played = c.versus.won + c.versus.lost + c.versus.draws;
  const name = useCallback((id: string) => badgeName(a, id), [a]);
  const stats: [string, number][] = [
    [a.player.week, c.weekXp], [a.player.streak, c.streak.best], [a.player.episodes, c.stats.episodes],
    [a.player.right, c.stats.right], [a.player.survival, c.stats.survival], [a.player.duels, c.stats.duels.won],
  ];
  return (
    <div data-testid="player-card">
      <div className="flex items-center gap-4">
        <span className="rounded-full p-1" style={{ background: `conic-gradient(${lv.level.color} ${lv.progress * 360}deg, rgba(255,255,255,.1) 0)` }}><PersonIcon person={c} size={68} online={c.online} /></span>
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xl font-black"><bdi className="truncate">{c.name}</bdi>{c.badge && <span title={name(c.badge.id)}>{c.badge.emoji}</span>}</p>
          <p className="text-sm text-ink-muted" dir="auto">@{c.username}</p>
          <p className="mt-1 text-sm font-bold">{lv.level.emoji} {t.ranks[lv.level.tier]} · <span dir="ltr">{num(c.xp)} XP</span></p>
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-2">
        {stats.map(([label, value]) => (
          <div key={label} className="flex flex-col rounded-xl border border-white/[0.07] bg-void/40 p-3">
            <dt className="order-2 text-xs leading-snug text-ink-muted">{label}</dt>
            <dd className="text-lg font-black">{num(value)}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-6 text-sm font-extrabold">{a.badges.title}</h3>
      {c.badges.length ? (
        <ul className="mt-2 flex flex-wrap gap-2">
          {c.badges.map((b) => <li key={b.id} title={name(b.id)} className="flex items-center gap-1.5 rounded-full border border-orange/30 bg-orange/[0.07] py-1 pe-3 ps-2 text-xs font-bold"><span className="text-base">{b.emoji}</span>{name(b.id)}</li>)}
        </ul>
      ) : <p className="mt-1.5 text-sm text-ink-muted">{a.player.noBadges}</p>}
      {!c.me && (
        <>
          <h3 className="mt-6 text-sm font-extrabold">{a.player.versus}</h3>
          <p className="mt-1.5 text-sm text-ink-muted">{played ? a.player.score(num(c.versus.won), num(c.versus.draws), num(c.versus.lost)) : a.player.versusNone}</p>
          <TopicChips value={topic} onChange={setTopic} />
          <button type="button" className="btn-primary mt-4 w-full" disabled={busy} aria-label={`${a.duel.challenge}: ${isolate(c.name)}`} onClick={() => run(async () => navigate(`/app/arena/duel/${(await arenaApi.challenge(c.id, topic)).id}`))}><Swords className="h-4 w-4" /> {a.duel.challenge}</button>
        </>
      )}
    </div>
  );
}
