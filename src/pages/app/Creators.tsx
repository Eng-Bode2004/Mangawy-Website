// Viewers' side of the creators: /app/creators and /app/creators/:handle.
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clapperboard, ExternalLink, Pencil, Search, Sparkles } from 'lucide-react';
import { LiveError } from '@/api/live';
import { LINK_KEYS, creatorsApi, type CreatorListItem, type CreatorPage as PageData, type Hub } from '@/api/creators';
import { useI18n } from '@/i18n/I18nProvider';
import { useCreatorsText } from '@/i18n/creators';
import { useLive } from '@/hooks/useLive';
import { SectionTitle } from '@/components/app/TitleCards';
import { Countdown, CreatorAvatar, CreatorName, CreatorTile, FollowButton, ShareButton, StageCard, accentOf } from '@/components/creators/parts';
import { LoadError } from '@/components/shop/common';
import { Empty, PageLoader } from '@/components/ui/Feedback';
import { RowGhost, TitleCard } from './Titles';

const Rail = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-12">
    <SectionTitle title={title} />
    <div className="rail">{children}</div>
  </section>
);

export function CreatorsPage() {
  const t = useCreatorsText();
  const { lang, num } = useI18n();
  const me = useLive();
  const [hub, setHub] = useState<Hub | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<CreatorListItem[] | null>(null);
  const load = () => {
    setFailed(false);
    creatorsApi.hub(lang).then(setHub, () => setFailed(true));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [lang, me]);
  useEffect(() => {
    if (!search.trim()) return setFound(null);
    const ctrl = new AbortController();
    const id = window.setTimeout(() => creatorsApi.list(search.trim(), ctrl.signal).then((r) => setFound(r.items), () => undefined), 300);
    return () => {
      window.clearTimeout(id);
      ctrl.abort();
    };
  }, [search]);

  if (!hub) return failed ? <LoadError retry={load} /> : <PageLoader />;
  const follow = (id: string) => (on: boolean) => setHub({ ...hub, following: on ? [...hub.following, id] : hub.following.filter((x) => x !== id) });
  const start = <Link to="/studio" className="btn-primary"><Clapperboard className="h-4 w-4" /> {t.hub.start}</Link>;
  const row = (title: string, items: Hub['fresh']) => !!items.length && <Rail title={title}>{items.map((c) => <div key={c.id} className="w-36 shrink-0 sm:w-44"><TitleCard card={c} /></div>)}</Rail>;

  return (
    <div>
      <section className="glass-edge relative isolate overflow-hidden rounded-3xl p-6 sm:p-10">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(70%_120%_at_90%_0%,rgba(139,92,246,.45),transparent_60%),radial-gradient(60%_110%_at_0%_100%,rgba(255,122,26,.4),transparent_60%)]" />
        <div className="scanlines pointer-events-none absolute inset-0 -z-10 opacity-40" />
        <p className="hud-label flex items-center gap-2"><Sparkles className="h-3.5 w-3.5" /> {t.hub.kicker}</p>
        <h1 className="mt-3 max-w-2xl font-display text-3xl font-black leading-tight sm:text-5xl">{t.hub.title}</h1>
        <p className="mt-3 max-w-xl text-ink-muted sm:text-lg">{t.hub.copy}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <label className="relative min-w-[14rem] max-w-sm flex-1">
            <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={80} placeholder={t.hub.search} aria-label={t.hub.search} className="field ps-11" />
          </label>
          {start}
        </div>
      </section>

      {found ? (
        <section className="mt-8">
          {found.length ? <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{found.map((c) => <CreatorTile key={c.id} creator={c} following={hub.following.includes(c.id)} onFollow={follow(c.id)} />)}</div> : <p className="text-ink-muted">{t.hub.none}</p>}
        </section>
      ) : !hub.fresh.length ? (
        <div className="mt-8"><Empty icon={<Clapperboard className="h-7 w-7" />} title={t.hub.emptyTitle} copy={t.hub.emptyCopy} action={start} /></div>
      ) : (
        <>
          {!!hub.premieres.length && (
            <Rail title={t.hub.premieres}>
              {hub.premieres.map((c) => (
                <div key={c.id} className="w-[19rem] shrink-0 sm:w-96">
                  <StageCard card={c} note={c.premiere && <><span className="mb-1.5 block text-sm font-bold text-plasma">{t.hub.episodeAt(num(c.premiere.number))}</span><Countdown at={c.premiere.at} /></>} />
                </div>
              ))}
            </Rail>
          )}
          {row(t.hub.following, hub.fromFollowing)}
          <Rail title={t.hub.creators}>{hub.creators.map((c) => <div key={c.id} className="w-48 shrink-0"><CreatorTile creator={c} following={hub.following.includes(c.id)} onFollow={follow(c.id)} /></div>)}</Rail>
          {row(t.hub.trending, hub.trending)}
          {row(t.hub.fresh, hub.fresh)}
        </>
      )}
    </div>
  );
}

export function CreatorPage() {
  const { handle = '' } = useParams();
  const t = useCreatorsText();
  const { lang, num, dir } = useI18n();
  const me = useLive();
  const [data, setData] = useState<PageData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const load = () => {
    setError(null);
    creatorsApi.page(handle, lang).then(setData, setError);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [handle, lang, me]);
  const Back = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const back = <Link to="/app/creators" className="btn-ghost"><Back className="h-4 w-4" /> {t.page.back}</Link>;
  if (error) return error instanceof LiveError && [400, 404].includes(error.status) ? <Empty title={t.page.missing} action={back} /> : <LoadError retry={load} />;
  if (!data) return <PageLoader />;
  const c = data.creator;
  const color = accentOf(c);
  return (
    <div data-testid="creator-page">
      <section className="panel relative isolate overflow-hidden rounded-3xl" style={{ boxShadow: `0 40px 90px -60px ${color}` }}>
        <div className="relative h-40 overflow-hidden sm:h-60">
          {c.bannerUrl ? <img src={c.bannerUrl} alt="" className="kenburns h-full w-full object-cover opacity-80" /> : <div className="h-full w-full" style={{ background: `radial-gradient(90% 140% at 20% 0%, ${color}aa, transparent 60%), radial-gradient(70% 120% at 100% 100%, ${color}55, transparent 60%)` }} />}
          <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/30 to-transparent" />
        </div>
        <div className="relative -mt-14 p-5 pt-0 sm:-mt-16 sm:p-8 sm:pt-0">
          <CreatorAvatar creator={c} size={112} />
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-3xl font-black sm:text-4xl"><CreatorName creator={c} className="max-w-full" /></h1>
              <p dir="ltr" className="font-hud text-sm rtl:text-end" style={{ color }}>@{c.handle}</p>
              {c.tagline && <p className="mt-1 font-semibold"><bdi>{c.tagline}</bdi></p>}
            </div>
            <div className="flex flex-wrap gap-2">
              {data.isMe ? <Link to="/studio/profile" className="btn-ghost px-4 py-2 text-xs"><Pencil className="h-4 w-4" /> {t.page.edit}</Link> : <FollowButton creatorId={c.id} following={data.following} onChange={(r) => setData({ ...data, following: r.following, creator: { ...c, followers: r.followers } })} />}
              <ShareButton path={`/app/creators/${c.handle}`} title={c.name} />
            </div>
          </div>
          <p dir="auto" className="mt-4 max-w-3xl whitespace-pre-line text-start text-ink-muted">{c.bio}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {LINK_KEYS.filter((k) => c.links[k]).map((k) => <a key={k} href={c.links[k]} target="_blank" rel="noopener noreferrer nofollow" className="chip">{t.links[k]} <ExternalLink className="h-3.5 w-3.5" /></a>)}
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([[t.page.followers, c.followers], [t.page.views, data.stats.views], [t.page.likes, data.stats.likes], [t.page.episodes, data.stats.episodes]] as const).map(([label, n]) => (
              <div key={label} className="rounded-2xl border border-white/[0.08] bg-white/[0.04] px-4 py-3">
                <dt className="text-xs text-ink-muted">{label}</dt>
                <dd className="font-display text-2xl font-black">{num(n, { notation: n >= 10_000 ? 'compact' : 'standard' })}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section className="mt-10">
        <SectionTitle title={t.page.titles} />
        {data.items.length ? <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">{data.items.map((a) => <TitleCard key={a.id} card={a} />)}</div> : <p className="text-ink-muted">{t.page.empty}</p>}
      </section>
    </div>
  );
}

/** Home: the newest from creators; nothing while there is none. */
export function CreatorsRow({ seeAll }: { seeAll: string }) {
  const t = useCreatorsText();
  const { lang } = useI18n();
  const [hub, setHub] = useState<Hub | 'none' | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    creatorsApi.hub(lang, ctrl.signal).then(setHub, () => !ctrl.signal.aborted && setHub('none'));
    return () => ctrl.abort();
  }, [lang]);
  if (hub === 'none' || (hub && !hub.fresh.length)) return null;
  return (
    <section className="mt-12" data-testid="row-creators">
      <SectionTitle kicker={t.home.kicker} title={t.home.title} action={<Link to="/app/creators" className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-sm font-bold text-plasma backdrop-blur-md transition hover:border-orange/50 hover:bg-orange/10">{seeAll}</Link>} />
      {!hub ? <RowGhost /> : (
        <>
          <div className="rail mb-2 !gap-3">
            {hub.creators.slice(0, 14).map((c) => (
              <Link key={c.id} to={`/app/creators/${c.handle}`} className="w-20 shrink-0 pt-1 text-center">
                <CreatorAvatar creator={c} size={64} />
                <CreatorName creator={c} className="mt-1 max-w-full justify-center text-xs font-bold" />
              </Link>
            ))}
          </div>
          <div className="rail">{hub.fresh.slice(0, 14).map((a) => <div key={a.id} className="w-36 shrink-0 sm:w-44"><TitleCard card={a} /></div>)}</div>
        </>
      )}
    </section>
  );
}
