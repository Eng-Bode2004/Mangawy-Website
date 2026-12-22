import { Check, Gift, RefreshCw } from 'lucide-react';
import { arenaApi, type ArenaMe, type Quest } from '@/api/arena';
import { useArenaText } from '@/i18n/arena';
import { useI18n } from '@/i18n/I18nProvider';
import { useToast } from '@/components/ui/Feedback';
import { Bar, useAction, useTimeLeft } from './common';

const isReady = (q: Quest) => q.value >= q.target && !q.claimed;
const seasonReady = (me: ArenaMe) => !me.season.claimed && me.season.tasks.every((x) => x.value >= x.target);
/** Rewards waiting to be collected. */
export const readyCount = (me: ArenaMe) => [...me.daily.items, me.daily.bonus, ...me.weekly.items, me.weekly.bonus].filter(isReady).length + (seasonReady(me) ? 1 : 0);

export function Quests({ me, refresh }: { me: ArenaMe; refresh: () => Promise<void> }) {
  const a = useArenaText();
  const { num } = useI18n();
  const toast = useToast();
  const { busy, run } = useAction();
  const got = async (from: Promise<{ xp: number }>) => {
    const { xp } = await from;
    toast(a.quests.got(num(xp)));
    await refresh();
  };
  const collect = (id: string) => () => run(() => got(arenaApi.claim(id)));
  const swap = (id: string) => () => run(async () => {
    await arenaApi.swapQuest(id);
    await refresh();
    toast(a.quests.swapped);
  });
  const s = me.season;
  const left = useTimeLeft(s.endsAt);
  const ready = readyCount(me);
  return (
    <>
      {ready > 1 && (
        <button type="button" disabled={busy} onClick={() => run(() => got(arenaApi.claimAll()))} data-testid="claim-all" className="btn-primary mb-6 w-full">
          <Gift className="h-4 w-4" /> {a.quests.all} ({num(ready)})
        </button>
      )}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <QuestList title={a.quests.daily} {...me.daily} bonusText={a.quests.bonus.daily} busy={busy} collect={collect} swap={me.daily.canSwap ? swap : undefined} />
          <section className="panel relative overflow-hidden p-5 sm:p-6">
            <div aria-hidden="true" className="absolute -end-8 -top-8 text-[8rem] opacity-10">{s.badge}</div>
            <p className="text-sm font-bold text-cyan">{a.season.kicker}</p>
            <h2 className="text-xl font-black">{a.season.names[s.name]} {s.badge}</h2>
            <p className="text-sm text-ink-muted">{a.season.ends(left)}</p>
            <ul className="mt-4 space-y-3">
              {s.tasks.map((x) => (
                <li key={x.id}>
                  <div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="font-bold">{a.quests.names[x.id]?.(num(x.target))}</span><span dir="ltr" className="text-ink-muted">{num(x.value)} / {num(x.target)}</span></div>
                  <Bar value={x.value} target={x.target} done={x.value >= x.target} />
                </li>
              ))}
            </ul>
            {seasonReady(me)
              ? <button type="button" className="btn-primary mt-5" disabled={busy} onClick={collect('season')}><Gift className="h-4 w-4" /> {a.season.claim(s.badge)}</button>
              : <p className="mt-4 text-sm font-bold text-plasma">{s.claimed ? a.season.done(s.badge) : a.season.reward(s.badge, num(s.xp))}</p>}
          </section>
        </div>
        <QuestList title={a.quests.weekly} {...me.weekly} bonusText={a.quests.bonus.weekly} busy={busy} collect={collect} />
      </div>
    </>
  );
}

type Collect = (id: string) => () => void;

function QuestList({ title, items, bonus, bonusText, endsAt, busy, collect, swap }: { title: string; items: Quest[]; bonus: Quest; bonusText: string; endsAt: string; busy: boolean; collect: Collect; swap?: Collect }) {
  const a = useArenaText();
  const { num } = useI18n();
  const left = useTimeLeft(endsAt);
  return (
    <section className="panel p-5 sm:p-6">
      <h2 className="text-xl font-black">{title}</h2>
      <p className="text-sm text-ink-muted">{a.quests.resets(left)}</p>
      <ul className="mt-4 space-y-2.5">
        {items.map((q) => <Row key={q.id} q={q} text={a.quests.names[q.id]?.(num(q.target)) ?? ''} busy={busy} collect={collect} swap={q.value < q.target ? swap : undefined} />)}
        <Row q={bonus} text={bonusText} bonus busy={busy} collect={collect} />
      </ul>
    </section>
  );
}

function Row({ q, text, bonus, busy, collect, swap }: { q: Quest; text: string; bonus?: boolean; busy: boolean; collect: Collect; swap?: Collect }) {
  const a = useArenaText();
  const { num } = useI18n();
  const ready = isReady(q);
  return (
    <li data-testid={q.id} className={`flex items-center gap-3 rounded-2xl border p-3.5 ${ready ? 'border-orange/50 bg-orange/[0.07]' : bonus ? 'border-dashed border-plasma/40 bg-plasma/[0.05]' : 'border-white/[0.07] bg-void/40'}`}>
      {bonus && <span aria-hidden="true" className={`text-3xl ${q.claimed ? 'opacity-50' : ''}`}>🎁</span>}
      <div className="min-w-0 flex-1">
        <p className={`font-bold ${q.claimed ? 'text-ink-muted' : ''}`}>{text}</p>
        <div className="mt-2 flex items-center gap-3"><div className="flex-1"><Bar value={q.value} target={q.target} done={q.claimed} /></div><span dir="ltr" className="shrink-0 text-xs text-ink-muted">{num(q.value)} / {num(q.target)}</span></div>
      </div>
      {swap && (
        <button type="button" disabled={busy} onClick={swap(q.id)} aria-label={`${a.quests.swap}: ${text}`} title={a.quests.swap} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 text-ink-muted transition hover:border-cyan/60 hover:text-cyan disabled:opacity-50"><RefreshCw className="h-4 w-4" /></button>
      )}
      {ready
        ? <button type="button" disabled={busy} onClick={collect(q.id)} className="btn-primary shrink-0 !px-3 !py-2 !text-xs !tracking-normal">{a.quests.claim(num(q.xp))}</button>
        : <span className={`shrink-0 text-sm font-extrabold ${q.claimed ? 'flex items-center gap-1 text-mint' : 'text-ink-muted'}`}>{q.claimed ? <><Check className="h-4 w-4" /> {a.quests.claimed}</> : <span dir="ltr">+{num(q.xp)} XP</span>}</span>}
    </li>
  );
}
