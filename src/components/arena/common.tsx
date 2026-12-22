import { useCallback, useEffect, useState } from 'react';
import { TOPICS, type Question, type Topic } from '@/api/arena';
import { LiveError } from '@/api/live';
import { useArenaText } from '@/i18n/arena';
import { useI18n } from '@/i18n/I18nProvider';
import { isolate } from '@/components/chat/Conversation';
import { useToast } from '@/components/ui/Feedback';

export function useArenaError() {
  const a = useArenaText();
  const { t } = useI18n();
  return useCallback((e: unknown) => (e instanceof LiveError && (a.errors[String(e.details?.reason)] ?? a.errors[e.code])) || t.common.error, [a, t]);
}

/** Runs one request at a time; says what went wrong. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const say = useArenaError();
  const toast = useToast();
  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast(say(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/** "2 days 4 hours", "35 minutes": the two largest parts of the time until `iso`. Keeps itself current. */
export function useTimeLeft(iso: string) {
  const { num } = useI18n();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const minutes = Math.max(1, Math.ceil((Date.parse(iso) - now) / 60_000));
  const unit = (n: number, unit: string) => (n ? num(n, { style: 'unit', unit, unitDisplay: 'long' }) : '');
  const [d, h, m] = [Math.floor(minutes / 1440), Math.floor((minutes % 1440) / 60), minutes % 60];
  return (d ? [unit(d, 'day'), unit(h, 'hour')] : [unit(h, 'hour'), unit(m, 'minute')]).filter(Boolean).join(' ');
}

export function Bar({ value, target, done }: { value: number; target: number; done?: boolean }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={value} aria-valuemax={target}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${done ? 'bg-mint' : 'bg-gradient-to-r from-plasma to-orange'}`} style={{ width: `${(value / target) * 100}%` }} />
    </div>
  );
}

type Text = ReturnType<typeof useArenaText>;
export function badgeName(a: Text, id: string) {
  if (!id.startsWith('season-')) return a.badges.names[id] ?? '';
  const [, season, year] = id.split('-');
  return `${a.season.names[season as keyof typeof a.season.names]} ${year}`;
}
export function questionText(a: Text, q: Question) {
  const s = isolate(q.subject);
  return q.kind === 'voiceActor' ? a.round.q.voiceActor(s, isolate(q.show ?? '')) : a.round.q[q.kind](s);
}

const MEDALS = ['🥇', '🥈', '🥉'];
export function Medal({ rank, className = '' }: { rank: number; className?: string }) {
  const { num } = useI18n();
  const medal = MEDALS[rank - 1];
  return <span className={`shrink-0 text-center font-display font-black text-ink-muted ${className}`}>{medal ? <span role="img" className="text-xl" aria-label={num(rank)}>{medal}</span> : num(rank)}</span>;
}

/** One of a few. */
export function Chips<T extends string>({ options, names, value, onChange, label }: { options: readonly T[]; names: Record<T, string>; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="mt-2 flex flex-wrap gap-2">
      {options.map((o) => <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(o)} className={`chip ${value === o ? 'chip-on' : ''}`}>{names[o]}</button>)}
    </div>
  );
}
export function TopicChips({ value, onChange }: { value: Topic; onChange: (t: Topic) => void }) {
  const { trivia } = useArenaText();
  return <Chips options={TOPICS} names={trivia.topics} value={value} onChange={onChange} label={trivia.topic} />;
}
