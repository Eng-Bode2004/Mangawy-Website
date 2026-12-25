import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Check, Heart, Pin, Play, Plus, Send, Share2, Trash2 } from 'lucide-react';
import { LiveError } from '@/api/live';
import { ACCENTS, creatorsApi, type CommentPage, type CreatorCard, type CreatorListItem, type PublicCreator, type TitleExtras } from '@/api/creators';
import { useI18n } from '@/i18n/I18nProvider';
import { useCreatorsText } from '@/i18n/creators';
import { useToast } from '@/components/ui/Feedback';

/** What to tell the person about a failed request, and the form field to blame. */
export function useCreatorError() {
  const { t } = useI18n();
  const c = useCreatorsText();
  return (e: unknown): { text: string; field?: string } => {
    if (!(e instanceof LiveError)) return { text: t.common.error };
    const field = e.field?.split('.')[0];
    return { text: c.errors[String(e.details?.reason)] ?? (field ? c.form.errors[field] : undefined) ?? c.errors[e.code] ?? t.common.error, field };
  };
}

export const accentOf = (c: Pick<PublicCreator, 'accent'>) => ACCENTS[c.accent] ?? ACCENTS.orange;

export function CreatorAvatar({ creator, size = 48, className = '' }: { creator: Pick<PublicCreator, 'name' | 'avatarUrl' | 'accent'>; size?: number; className?: string }) {
  const color = accentOf(creator);
  return (
    <span className={`relative inline-grid shrink-0 place-items-center rounded-full p-[2px] ${className}`} style={{ width: size, height: size, background: `conic-gradient(from 210deg, ${color}, transparent 35%, ${color} 70%, #ffffff55, ${color})`, boxShadow: `0 0 ${Math.round(size / 3)}px -4px ${color}` }}>
      {creator.avatarUrl ? (
        <img src={creator.avatarUrl} alt="" className="h-full w-full rounded-full bg-deep object-cover" />
      ) : (
        <span className="grid h-full w-full place-items-center rounded-full bg-deep font-display font-black" style={{ fontSize: size * 0.38, color }}>{[...creator.name.trim()][0]?.toUpperCase() ?? '?'}</span>
      )}
    </span>
  );
}

export function CreatorName({ creator, className = '' }: { creator: Pick<PublicCreator, 'name' | 'verified'>; className?: string }) {
  const t = useCreatorsText();
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      <bdi className="truncate">{creator.name}</bdi>
      {creator.verified && <BadgeCheck className="h-[1.05em] w-[1.05em] shrink-0 text-cyan" aria-label={t.verified} />}
    </span>
  );
}

/** Follow / following. The count shown elsewhere follows through `onChange`. */
export function FollowButton({ creatorId, following, onChange, className = '' }: { creatorId: string; following: boolean; onChange: (r: { following: boolean; followers: number }) => void; className?: string }) {
  const t = useCreatorsText();
  const toast = useToast();
  const errorOf = useCreatorError();
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    try {
      onChange(await creatorsApi.follow(creatorId, !following));
    } catch (e) {
      toast(errorOf(e).text);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" aria-pressed={following} disabled={busy} onClick={() => void toggle()} className={`${following ? 'btn-ghost' : 'btn-primary'} px-4 py-2 text-xs ${className}`}>
      {following ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />} {following ? t.following : t.follow}
    </button>
  );
}

export function ShareButton({ path, title }: { path: string; title: string }) {
  const t = useCreatorsText();
  const toast = useToast();
  const share = async () => {
    const url = `${window.location.origin}${path}`;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast(t.copied);
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast(t.failed);
    }
  };
  return <button type="button" onClick={() => void share()} className="btn-ghost px-4 py-2 text-xs"><Share2 className="h-4 w-4" /> {t.share}</button>;
}

/** Time left until a premiere, ticking. */
export function Countdown({ at, className = '' }: { at: string; className?: string }) {
  const t = useCreatorsText().countdown;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const left = Math.floor((Date.parse(at) - now) / 1000);
  if (left <= 0) return <span className={`font-bold text-plasma ${className}`}>{t.now}</span>;
  const parts: [number, string][] = [[Math.floor(left / 86400), t.d], [Math.floor(left / 3600) % 24, t.h], [Math.floor(left / 60) % 60, t.m], [left % 60, t.s]];
  return (
    <span className={`inline-flex gap-1.5 ${className}`} role="timer">
      {(parts[0]![0] ? parts : parts.slice(1)).map(([n, unit]) => (
        <span key={unit} className="min-w-[2.7rem] rounded-lg border border-white/15 bg-void/60 px-1.5 py-1 text-center font-display text-base font-black tabular-nums backdrop-blur-md">
          {String(n).padStart(2, '0')}<span className="ms-0.5 text-[10px] font-bold text-ink-muted">{unit}</span>
        </span>
      ))}
    </span>
  );
}

/** A creator in a row or grid. */
export function CreatorTile({ creator, following, onFollow }: { creator: CreatorListItem; following?: boolean; onFollow?: (on: boolean) => void }) {
  const t = useCreatorsText();
  const { num } = useI18n();
  const [count, setCount] = useState(creator.followers);
  const color = accentOf(creator);
  return (
    <div className="panel group relative overflow-hidden p-4 text-center transition duration-300 hover:-translate-y-1" style={{ boxShadow: `0 24px 50px -34px ${color}` }} data-testid="creator-tile">
      <div className="absolute inset-x-0 top-0 h-20 overflow-hidden rounded-t-2xl">
        {creator.bannerUrl ? <img src={creator.bannerUrl} alt="" loading="lazy" className="h-full w-full object-cover opacity-50 transition duration-700 group-hover:scale-110" /> : <div className="h-full w-full opacity-40" style={{ background: `radial-gradient(circle at 30% 0%, ${color}, transparent 70%)` }} />}
        <div className="absolute inset-0 bg-gradient-to-t from-panel to-transparent" />
      </div>
      <Link to={`/app/creators/${creator.handle}`} className="relative block">
        <CreatorAvatar creator={creator} size={72} className="mt-4" />
        <CreatorName creator={creator} className="mt-2 max-w-full justify-center font-extrabold group-hover:text-plasma" />
        <span dir="ltr" className="block truncate font-hud text-xs text-ink-dim">@{creator.handle}</span>
        <span className="mt-1 block text-xs text-ink-muted">{t.followers(num(count))} · {t.titles(num(creator.titles))}</span>
      </Link>
      {onFollow && <FollowButton creatorId={creator.id} following={!!following} className="relative mt-3 w-full" onChange={(r) => { setCount(r.followers); onFollow(r.following); }} />}
    </div>
  );
}

/** A wide card for a title: picture, name, creator and its premiere. */
export function StageCard({ card, note }: { card: CreatorCard; note?: ReactNode }) {
  const t = useCreatorsText();
  const { num } = useI18n();
  return (
    <Link to={`/app/title/${card.id}`} className="holo group relative block aspect-[16/10] overflow-hidden rounded-2xl ring-1 ring-white/10 transition duration-500 hover:-translate-y-1 hover:shadow-neon">
      {(card.bannerUrl ?? card.coverUrl) && <img src={(card.bannerUrl ?? card.coverUrl)!} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />}
      <span className="absolute inset-0 bg-gradient-to-t from-void via-void/40 to-transparent" />
      <span className="absolute inset-x-0 bottom-0 p-4">
        {note}
        <span className="mt-2 block truncate text-lg font-extrabold"><bdi>{card.title}</bdi></span>
        <span className="mt-0.5 flex items-center gap-3 text-sm text-ink-muted">
          {card.creator && <CreatorName creator={card.creator} />}
          {card.likes > 0 && <span className="inline-flex items-center gap-1"><Heart className="h-3.5 w-3.5 text-magenta" aria-label={t.page.likes} /> {num(card.likes)}</span>}
        </span>
      </span>
      <span className="absolute end-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-orange text-void opacity-0 shadow-neon transition group-hover:opacity-100"><Play className="h-4 w-4 fill-current" /></span>
    </Link>
  );
}

// ── On a title's page ────────────────────────────────────────────────────

/** Who made it, follow, like, share, and the next premiere. Nothing for titles that are not a creator's. */
export function useTitleExtras(titleId: string, isCreators: boolean) {
  const [extras, setExtras] = useState<TitleExtras | null>(null);
  useEffect(() => {
    setExtras(null);
    if (!isCreators) return;
    let on = true;
    creatorsApi.extras(titleId).then((x) => on && x.creator && setExtras(x as TitleExtras), () => undefined);
    return () => void (on = false);
  }, [titleId, isCreators]);
  return [extras, setExtras] as const;
}

export function CreatorStrip({ titleId, title, extras: x, onChange }: { titleId: string; title: string; extras: TitleExtras; onChange: (x: TitleExtras) => void }) {
  const t = useCreatorsText();
  const { num } = useI18n();
  const toast = useToast();
  const errorOf = useCreatorError();
  const next = x.premieres[0];
  const like = async () => {
    try {
      onChange({ ...x, ...(await creatorsApi.like(titleId, !x.liked)) });
    } catch (e) {
      toast(errorOf(e).text);
    }
  };
  return (
    <div className="mt-5 space-y-3" data-testid="creator-strip">
      <div className="panel flex flex-wrap items-center gap-3 p-3" style={{ borderColor: `${accentOf(x.creator)}55` }}>
        <Link to={`/app/creators/${x.creator.handle}`} className="group flex min-w-0 flex-1 basis-48 items-center gap-3">
          <CreatorAvatar creator={x.creator} />
          <span className="min-w-0">
            <CreatorName creator={x.creator} className="max-w-full font-extrabold group-hover:text-plasma" />
            <span className="block truncate text-xs text-ink-muted">{t.followers(num(x.creator.followers))}</span>
          </span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {!x.isMe && <FollowButton creatorId={x.creator.id} following={x.following} onChange={(r) => onChange({ ...x, following: r.following, creator: { ...x.creator, followers: r.followers } })} />}
          <button type="button" aria-pressed={x.liked} aria-label={x.liked ? t.liked : t.like} onClick={() => void like()} className={`btn border px-4 py-2 text-xs cut-sm ${x.liked ? 'border-magenta/60 bg-magenta/15 text-magenta' : 'border-edge bg-white/[0.03] hover:border-magenta/50'}`}>
            <Heart className={`h-4 w-4 ${x.liked ? 'fill-current' : ''}`} /> {num(x.likes)}
          </button>
          <ShareButton path={`/app/title/${titleId}`} title={title} />
        </div>
      </div>
      {next && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-plasma/40 bg-plasma/10 px-4 py-3">
          <span className="font-extrabold text-plasma">{t.premiere(num(next.number))}</span>
          <Countdown at={next.at} />
        </div>
      )}
    </div>
  );
}

export function Comments({ titleId }: { titleId: string }) {
  const c = useCreatorsText();
  const t = c.comments;
  const { num, ago } = useI18n();
  const toast = useToast();
  const errorOf = useCreatorError();
  const [data, setData] = useState<CommentPage | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let on = true;
    creatorsApi.comments(titleId).then((r) => on && setData(r), () => undefined);
    return () => void (on = false);
  }, [titleId]);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast(errorOf(e).text);
    } finally {
      setBusy(false);
    }
  };
  if (!data) return null;
  const again = async () => setData(await creatorsApi.comments(titleId));
  return (
    <section className="mt-10" data-testid="comments">
      <h2 className="text-xl font-extrabold">{t.title} <span className="font-hud text-sm text-ink-dim">{num(data.total)}</span></h2>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void run(async () => { setData(await creatorsApi.comment(titleId, text.trim())); setText(''); }); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} dir="auto" className="field" placeholder={t.hint} aria-label={t.hint} />
        <button type="submit" disabled={busy || !text.trim()} className="btn-primary px-4" aria-label={t.send}><Send className="h-4 w-4 rtl:-scale-x-100" /></button>
      </form>
      {!data.items.length && <p className="mt-4 text-sm text-ink-muted">{t.empty}</p>}
      <ul className="mt-4 space-y-2">
        {data.items.map((m) => (
          <li key={m.id} className={`rounded-2xl border p-3.5 ${m.pinned ? 'border-plasma/40 bg-plasma/[0.07]' : 'border-white/[0.08] bg-white/[0.03]'}`}>
            {m.pinned && <p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-plasma"><Pin className="h-3.5 w-3.5" /> {t.pinned}</p>}
            <div className="flex items-center gap-2 text-sm">
              <bdi className="truncate font-extrabold">{m.author.name}</bdi>
              {m.author.isCreator && <span className="rounded-full bg-orange/20 px-2 py-0.5 text-[11px] font-bold text-plasma">{t.creator}</span>}
              <span className="text-xs text-ink-dim">{ago(Date.parse(m.createdAt))}</span>
              <span className="ms-auto flex gap-1">
                {m.canPin && <button type="button" disabled={busy} title={m.pinned ? t.unpin : t.pin} aria-label={m.pinned ? t.unpin : t.pin} className="p-1.5 text-ink-dim hover:text-plasma" onClick={() => void run(async () => { await creatorsApi.pinComment(m.id, !m.pinned); await again(); })}><Pin className="h-4 w-4" /></button>}
                {m.canDelete && <button type="button" disabled={busy} title={t.remove} aria-label={t.remove} className="p-1.5 text-ink-dim hover:text-magenta" onClick={() => void run(async () => { await creatorsApi.deleteComment(m.id); await again(); })}><Trash2 className="h-4 w-4" /></button>}
              </span>
            </div>
            <p dir="auto" className="mt-1 whitespace-pre-line break-words text-start text-[15px] text-ink-muted">{m.text}</p>
          </li>
        ))}
      </ul>
      {data.items.length < data.total && (
        <button type="button" disabled={busy} className="btn-ghost mt-4" onClick={() => void run(async () => { const more = await creatorsApi.comments(titleId, Math.floor(data.items.length / data.limit) + 1); setData({ ...more, items: [...data.items, ...more.items.filter((m) => !data.items.some((x) => x.id === m.id))] }); })}>{t.more}</button>
      )}
    </section>
  );
}
