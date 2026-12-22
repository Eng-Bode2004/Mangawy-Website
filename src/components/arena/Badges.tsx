// Badges, the last twelve weeks, and the latest XP.
import { useMemo } from 'react';
import { arenaApi, type ArenaMe } from '@/api/arena';
import { useArenaText } from '@/i18n/arena';
import { useI18n } from '@/i18n/I18nProvider';
import { calendarDays } from '@/lib/arena';
import { isolate } from '@/components/chat/Conversation';
import { useToast } from '@/components/ui/Feedback';
import { Bar, badgeName, useAction } from './common';

export function Badges({ me, refresh }: { me: ArenaMe; refresh: () => Promise<void> }) {
  const a = useArenaText();
  const { num, lang } = useI18n();
  const toast = useToast();
  const { busy, run } = useAction();
  const when = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const wear = (id: string) => () => run(async () => {
    await arenaApi.wearBadge(me.badge?.id === id ? null : id);
    await refresh();
    toast(a.badges.saved);
  });
  const text = (r: ArenaMe['recent'][number]) =>
    r.kind === 'EPISODE' ? (r.anime ? (r.anime.episode === null ? isolate(r.anime.title) : a.badges.entry.episode(isolate(r.anime.title), num(r.anime.episode))) : '')
    : r.kind === 'QUEST' ? (a.quests.names[r.quest ?? '']?.(num(r.questTarget ?? 0)) ?? '')
    : r.kind === 'DUEL' ? a.badges.entry.DUEL(r.other ? isolate(r.other) : '')
    : a.badges.entry[r.kind];
  const icon = { EPISODE: '🎬', TRIVIA: '🧠', DUEL: '⚔️', QUEST: '🎁', SEASON: me.season.badge };
  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="panel p-5 sm:p-6">
        <div className="flex items-baseline justify-between"><h2 className="text-xl font-black">{a.badges.title}</h2><span className="text-sm font-bold text-ink-muted">{a.badges.of(num(me.badges.filter((b) => b.earned).length), num(me.badges.length))}</span></div>
        <p className="text-sm text-ink-muted">{a.badges.wearCopy}</p>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {me.badges.map((b) => {
            const worn = me.badge?.id === b.id;
            const inside = (
              <>
                <span className={`text-4xl ${b.earned ? '' : 'opacity-40 grayscale'}`}>{b.emoji}</span>
                <span className="mt-2 text-sm font-bold leading-snug">{badgeName(a, b.id)}</span>
              </>
            );
            const box = 'flex h-full w-full flex-col items-center rounded-2xl border p-4 text-center';
            return (
              <li key={b.id} data-testid={`badge-${b.id}`}>
                {b.earned ? (
                  <button type="button" disabled={busy} aria-pressed={worn} onClick={wear(b.id)} className={`${box} transition ${worn ? 'border-orange bg-orange/20 shadow-neon' : 'border-orange/40 bg-orange/[0.08] hover:border-orange'}`}>
                    {inside}
                    {worn && <span className="mt-1 text-xs font-bold text-plasma">{a.badges.worn}</span>}
                  </button>
                ) : (
                  <div className={`${box} border-white/[0.07] bg-void/40`}>
                    {inside}
                    <div className="mt-auto w-full pt-3"><Bar value={b.value} target={b.target} /><p dir="ltr" className="mt-1 text-xs text-ink-muted">{num(b.value)} / {num(b.target)}</p></div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <div className="space-y-6">
        <Calendar activity={me.activity} />
        <section className="panel p-5 sm:p-6">
          <h2 className="text-xl font-black">{a.badges.recent}</h2>
          {me.recent.length ? (
            <ul className="mt-2 divide-y divide-white/[0.06]">
              {me.recent.map((r) => (
                <li key={r.at + r.kind + r.quest} className="flex items-center gap-3 py-2.5">
                  <span className="text-xl" aria-hidden="true">{icon[r.kind]}</span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-bold leading-snug">{text(r)}</span><span className="text-xs text-ink-muted">{when.format(new Date(r.at))}</span></span>
                  <span dir="ltr" className="shrink-0 text-sm font-extrabold text-plasma">+{num(r.xp)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-ink-muted">{a.badges.noRecent}</p>}
        </section>
      </div>
    </div>
  );
}

/** Nothing, then more and more things done that day. */
const SHADES = ['bg-white/[0.07]', 'bg-orange/30', 'bg-orange/50', 'bg-orange/75', 'bg-orange'];
const shade = (n: number) => SHADES[n === 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 7 ? 3 : 4]!;

/** One column a week, Monday on top. */
function Calendar({ activity }: { activity: ArenaMe['activity'] }) {
  const a = useArenaText();
  const { num, lang } = useI18n();
  const days = useMemo(() => calendarDays(activity), [activity]);
  const date = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  return (
    <section className="panel p-5 sm:p-6" data-testid="calendar">
      <div className="flex items-baseline justify-between gap-3"><h2 className="text-xl font-black">{a.calendar.title}</h2><span className="text-sm font-bold text-ink-muted">{a.calendar.days(num(activity.days.length))}</span></div>
      <ul className="mt-4 grid max-w-sm grid-flow-col grid-cols-12 grid-rows-7 gap-1">
        {days.map((d) => {
          const label = a.calendar.cell(date.format(new Date(`${d.day}T00:00:00Z`)), num(d.n));
          return <li key={d.day} title={label} className={`aspect-square rounded-[4px] ${shade(d.n)} ${d.day === activity.today ? 'ring-1 ring-ink' : ''}`}>{d.n > 0 && <span className="sr-only">{label}</span>}</li>;
        })}
      </ul>
      <p aria-hidden="true" className="mt-3 flex max-w-sm items-center justify-end gap-1 text-xs text-ink-muted">{a.calendar.less} {SHADES.map((s) => <span key={s} className={`h-3 w-3 rounded-[3px] ${s}`} />)} {a.calendar.more}</p>
    </section>
  );
}
