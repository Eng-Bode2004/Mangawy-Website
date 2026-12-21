import { useState } from 'react';
import { shopApi, type SalesStats } from '@/api';
import { useApi } from '@/hooks/useApi';
import { useI18n } from '@/i18n/I18nProvider';
import { useShoppingText } from '@/i18n/shopping';
import { LoadError } from '@/components/shop/common';
import { PageLoader } from '@/components/ui/Feedback';

/** The shop's sales: delivered orders over the last week, month or quarter. */
export function SalesPanel() {
  const { num, money } = useI18n();
  const s = useShoppingText().shop;
  const [days, setDays] = useState(30);
  const { data, error, reload } = useApi(() => shopApi.stats(days), [days], 60_000);
  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-black">{s.sales}</h2>
          <p className="text-sm text-ink-muted">{s.salesCopy}</p>
        </div>
        <div className="flex gap-2">{[7, 30, 90].map((d) => <button key={d} type="button" className={`chip ${days === d ? 'chip-on' : ''}`} aria-pressed={days === d} onClick={() => setDays(d)}>{s.days(d)}</button>)}</div>
      </div>
      {!data ? (error ? <div className="mt-4"><LoadError retry={reload} /></div> : <PageLoader />) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              [s.revenue, money(data.period.revenue)],
              [s.delivered, num(data.period.delivered)],
              [s.average, money(data.period.averageOrder)],
              [s.waiting, `${num(data.open.orders)} · ${money(data.open.value)}`],
            ].map(([k, v]) => <div key={k} className="panel p-4"><p className="label">{k}</p><p className="font-display text-xl font-black">{v}</p></div>)}
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[1.6fr_1fr]">
            <div className="panel min-w-0 p-4">
              <p className="label">{s.perDay}</p>
              {data.period.revenue > 0 ? <DailyBars series={data.series} /> : <p className="py-10 text-center text-ink-muted">{s.noSales}</p>}
            </div>
            <div className="panel min-w-0 p-4">
              <p className="label">{s.best}</p>
              {data.topProducts.length ? (
                <ol className="mt-2 space-y-2">
                  {data.topProducts.slice(0, 5).map((p) => (
                    <li key={p.itemId} className="flex items-baseline justify-between gap-3"><span className="min-w-0 truncate font-semibold">{p.name}</span><span className="shrink-0 text-sm text-ink-muted">{s.sold(num(p.quantity))} · {money(p.revenue)}</span></li>
                  ))}
                </ol>
              ) : <p className="py-10 text-center text-ink-muted">{s.noSales}</p>}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

/** One bar per day, oldest on the left; hover, tap or focus a day for its numbers. */
function DailyBars({ series }: { series: SalesStats['series'] }) {
  const { num, money, date } = useI18n();
  const s = useShoppingText().shop;
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(...series.map((d) => d.revenue));
  const shown = at === null ? undefined : series[at];
  const day = (d: string) => date(Date.parse(`${d}T12:00:00Z`));
  return (
    <div>
      <p className="h-6 text-sm text-ink-muted" aria-live="polite">{shown ? <><b className="text-ink">{day(shown.date)}</b> · {money(shown.revenue)} · {s.delivered}: {num(shown.delivered)}</> : null}</p>
      <div dir="ltr" className="mt-1 flex h-40 items-stretch gap-[2px] border-b border-white/15" onMouseLeave={() => setAt(null)}>
        {series.map((d, i) => (
          <button key={d.date} type="button" className="flex min-w-0 flex-1 items-end justify-center" onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => setAt(i)} aria-label={`${day(d.date)}: ${money(d.revenue)}`}>
            <span className={`w-full max-w-6 rounded-t bg-orange transition-opacity ${at !== null && at !== i ? 'opacity-50' : ''}`} style={{ height: d.revenue ? `max(3px, ${(d.revenue / max) * 100}%)` : 0 }} />
          </button>
        ))}
      </div>
      <div dir="ltr" className="mt-1.5 flex justify-between text-xs text-ink-dim"><span>{day(series[0]!.date)}</span><span>{day(series.at(-1)!.date)}</span></div>
    </div>
  );
}
