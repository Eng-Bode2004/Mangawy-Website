import { Swords } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { arenaApi, type Duel, type Topic } from '@/api/arena';
import { useArenaText } from '@/i18n/arena';
import { useI18n } from '@/i18n/I18nProvider';
import { useArenaEvents } from '@/lib/arena';
import { PersonIcon } from '@/components/chat/parts';
import { LoadError } from '@/components/shop/common';
import { Spinner } from '@/components/ui/Feedback';
import { TopicChips, useAction } from './common';

/** What a duel is waiting for, or how it ended. */
export function DuelTag({ duel }: { duel: Duel }) {
  const { duel: d } = useArenaText();
  const [text, tone] =
    duel.outcome === 'won' ? [d.won, 'border-mint/50 bg-mint/10 text-mint']
    : duel.outcome === 'lost' ? [d.lost, 'border-magenta/40 bg-magenta/10 text-magenta']
    : duel.outcome === 'draw' ? [d.draw, 'border-cyan/40 bg-cyan/10 text-cyan']
    : duel.state === 'CANCELLED' ? [d.cancelled, 'border-white/10 text-ink-dim']
    : duel.state === 'EXPIRED' ? [d.expired, 'border-white/10 text-ink-dim']
    : duel.myTurn ? [d.yourTurn, 'border-orange/60 bg-orange/15 text-plasma']
    : [duel.state === 'OPEN' ? d.waitingOpponent : d.theirTurn, 'border-white/15 text-ink-muted'];
  return <span className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-extrabold ${tone}`}>{text}</span>;
}

export function DuelCenter() {
  const a = useArenaText();
  const { num } = useI18n();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [duels, setDuels] = useState<Duel[] | null>(null);
  const [failed, setFailed] = useState(false);
  /** Choosing what a duel with a friend is about. */
  const [choosing, setChoosing] = useState(false);
  const [topic, setTopic] = useState<Topic>('mixed');
  const load = useCallback(() => arenaApi.duels().then((d) => { setDuels(d); setFailed(false); }, () => setFailed(true)), []);
  useEffect(() => void load(), [load]);
  useArenaEvents(useCallback(() => void load(), [load]));
  const open = (start: () => Promise<Duel>) => () => run(async () => navigate(`/app/arena/duel/${(await start()).id}`));

  return (
    <section className="panel p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-magenta/40 bg-magenta/10 text-magenta"><Swords className="h-6 w-6" /></span>
        <div>
          <h2 className="text-xl font-black">{a.duel.title}</h2>
          <p className="text-sm text-ink-muted">{a.duel.copy}</p>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button type="button" className="btn-primary" disabled={busy} onClick={open(arenaApi.findOpponent)}>{a.duel.find}</button>
        <button type="button" className="btn-ghost" aria-expanded={choosing} onClick={() => setChoosing((v) => !v)}>{a.duel.link}</button>
      </div>
      {choosing && (
        <div className="mt-3 animate-rise rounded-2xl border border-white/[0.07] bg-void/40 p-4">
          <p className="text-sm font-extrabold">{a.duel.about}</p>
          <TopicChips value={topic} onChange={setTopic} />
          <button type="button" className="btn-primary mt-4 w-full" disabled={busy} onClick={open(() => arenaApi.linkDuel(topic))}>{a.duel.makeLink}</button>
        </div>
      )}
      <h3 className="mt-7 text-sm font-extrabold text-ink-muted">{a.duel.mine}</h3>
      {!duels ? (
        failed ? <div className="mt-3"><LoadError retry={load} /></div> : <div className="grid h-24 place-items-center"><Spinner /></div>
      ) : duels.length ? (
        <ul className="mt-2 divide-y divide-white/[0.06]" data-testid="my-duels">
          {duels.map((d) => (
            <li key={d.id}>
              <Link to={`/app/arena/duel/${d.id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-white/[0.04]">
                <PersonIcon person={d.other} size={40} online={d.otherOnline} />
                <span className="min-w-0 flex-1">
                  <span dir="auto" className="block truncate font-bold ltr:text-left rtl:text-right">{d.other?.name ?? (d.state === 'OPEN' || d.state === 'EXPIRED' ? a.duel.anyone : a.duel.deleted)}</span>
                  {d.me && d.them && <span className="text-sm text-ink-muted">{num(d.me.points)} : {num(d.them.points)}</span>}
                </span>
                <DuelTag duel={d} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-ink-muted">{a.duel.none}</p>
      )}
    </section>
  );
}
