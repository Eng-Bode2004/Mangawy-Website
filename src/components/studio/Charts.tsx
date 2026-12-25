import { useState, type PointerEvent } from 'react';
import type { Overview } from '@/api/creators';
import { useI18n } from '@/i18n/I18nProvider';
import { useCreatorsText } from '@/i18n/creators';

export interface Point {
  /** Under the chart, and first in the hover box. */
  label: string;
  value: number;
  /** What the hover box says. */
  text: string;
}

/** One line over time (or over an episode). Hover, touch or the arrow keys read any point. */
export function LineChart({ points, max, format, color = '#FF7A1A', label }: { points: Point[]; max?: number; format: (n: number) => string; color?: string; label: string }) {
  const [at, setAt] = useState<number | null>(null);
  const top = max ?? niceTop(Math.max(...points.map((p) => p.value)));
  const x = (i: number) => (points.length > 1 ? (i / (points.length - 1)) * 100 : 50);
  const y = (v: number) => 100 - (v / top) * 100;
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join('');
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(points.length - 1, Math.round(((e.clientX - box.left) / box.width) * (points.length - 1)))));
  };
  const p = at === null ? undefined : points[at];
  return (
    <div dir="ltr" className="flex gap-2">
      <div className="flex w-9 shrink-0 flex-col justify-between pb-6 text-end font-hud text-[10px] text-ink-muted"><span>{format(top)}</span><span>{format(top / 2)}</span><span>{format(0)}</span></div>
      <div className="min-w-0 flex-1">
        <div
          role="img"
          aria-label={p ? `${p.label}: ${p.text}` : label}
          tabIndex={0}
          className="relative h-44 cursor-crosshair touch-pan-y"
          onPointerMove={move}
          onPointerDown={move}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (step) setAt((i) => Math.max(0, Math.min(points.length - 1, (i ?? points.length - 1 - step) + step)));
          }}
        >
          {[0, 50, 100].map((v) => <span key={v} className="absolute inset-x-0 h-px bg-white/[0.08]" style={{ top: `${v}%` }} />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            <path d={`${line}L${x(points.length - 1)},100L${x(0)},100Z`} fill={color} opacity=".14" />
            <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {p && at !== null && (
            <>
              <span className="absolute inset-y-0 w-px bg-white/30" style={{ left: `${x(at)}%` }} />
              <span className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-panel" style={{ left: `${x(at)}%`, top: `${y(p.value)}%`, background: color }} />
              <span className="pointer-events-none absolute top-1 z-10 whitespace-nowrap rounded-lg border border-white/15 bg-void/95 px-2.5 py-1.5 text-xs" style={{ left: `${x(at)}%`, transform: `translateX(${x(at) > 50 ? 'calc(-100% - 10px)' : '10px'})` }}>
                <bdi className="block text-ink-muted">{p.label}</bdi><bdi className="block font-bold">{p.text}</bdi>
              </span>
            </>
          )}
        </div>
        <div className="mt-2 flex justify-between font-hud text-[10px] text-ink-muted"><bdi>{points[0]?.label}</bdi><bdi>{points[Math.floor((points.length - 1) / 2)]?.label}</bdi><bdi>{points.at(-1)?.label}</bdi></div>
      </div>
    </div>
  );
}
/** A round number above the highest value, even so its half is whole. */
function niceTop(n: number) {
  if (n <= 2) return 2;
  const step = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 4, 6, 8, 10].map((k) => k * step).find((k) => k >= n) ?? n;
}

// The Egyptian week starts on Saturday.
const WEEK = [6, 0, 1, 2, 3, 4, 5];

/** Weekday × hour: brighter means more viewings. */
export function HoursMap({ hours }: { hours: Overview['hours'] }) {
  const s = useCreatorsText().studio;
  const { lang, num } = useI18n();
  const [at, setAt] = useState<{ day: number; hour: number } | null>(null);
  const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
  const dayName = (d: number, weekday: 'short' | 'long') => new Intl.DateTimeFormat(locale, { weekday, timeZone: 'UTC' }).format(Date.UTC(2023, 0, 1 + d)); // a Sunday
  const hourName = (h: number) => new Intl.DateTimeFormat(locale, { hour: 'numeric', hour12: true, timeZone: 'UTC' }).format(Date.UTC(2023, 0, 1, h));
  const of = (day: number, hour: number) => hours.find((x) => x.day === day && x.hour === hour)?.views ?? 0;
  const best = hours.reduce((a, b) => (b.views > a.views ? b : a));
  return (
    <div>
      <div className="grid grid-cols-[2.6rem_repeat(24,minmax(0,1fr))] gap-[2px]" onPointerLeave={() => setAt(null)}>
        {WEEK.map((d) => [
          <span key={d} className="self-center truncate text-[10px] text-ink-muted">{dayName(d, 'short')}</span>,
          ...Array.from({ length: 24 }, (_, h) => {
            const v = of(d, h);
            return <span key={`${d}-${h}`} onPointerEnter={() => setAt({ day: d, hour: h })} onPointerDown={() => setAt({ day: d, hour: h })} title={`${dayName(d, 'long')} ${hourName(h)}: ${s.viewsAt(num(v))}`} className={`aspect-square max-h-6 rounded-[3px] ${at?.day === d && at.hour === h ? 'ring-1 ring-white' : ''}`} style={{ background: v ? `rgba(255,122,26,${0.2 + 0.8 * (v / best.views)})` : 'rgba(255,255,255,.05)' }} />;
          }),
        ])}
        <span />
        {Array.from({ length: 4 }, (_, i) => <span key={i} className="col-span-6 text-[10px] text-ink-muted">{hourName(i * 6)}</span>)}
      </div>
      <p className="mt-3 text-sm font-bold text-plasma">{at ? `${dayName(at.day, 'long')} ${hourName(at.hour)}: ${s.viewsAt(num(of(at.day, at.hour)))}` : s.bestAt(dayName(best.day, 'long'), hourName(best.hour))}</p>
    </div>
  );
}
