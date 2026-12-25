import type { StudioTitleItem } from '@/api/creators';
import { useCreatorsText } from '@/i18n/creators';

const TONES = {
  draft: 'border-edge bg-white/5 text-ink-muted',
  review: 'border-plasma/50 bg-plasma/10 text-plasma',
  approved: 'border-cyan/40 bg-cyan/10 text-cyan',
  rejected: 'border-magenta/50 bg-magenta/10 text-magenta',
  removed: 'border-magenta/50 bg-magenta/10 text-magenta',
  live: 'border-mint/40 bg-mint/10 text-mint',
};

/** Where a title stands, in one word. */
export function StatusChip({ title: t }: { title: Pick<StudioTitleItem, 'live' | 'paused' | 'status'> }) {
  const s = useCreatorsText().studio;
  const [tone, label] = t.live ? (['live', s.live] as const) : t.paused && t.status === 'approved' ? (['draft', s.paused] as const) : ([t.status, s.status[t.status]] as const);
  return <Chip tone={tone}>{label}</Chip>;
}

export const Chip = ({ tone, children }: { tone: keyof typeof TONES; children: string }) => (
  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-extrabold ${TONES[tone]}`}>
    {tone === 'live' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" />}
    {children}
  </span>
);
