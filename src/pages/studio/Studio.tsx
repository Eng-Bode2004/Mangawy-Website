// The creator's studio: /studio (dashboard), /studio/titles and /studio/profile.
import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate, useOutletContext } from 'react-router-dom';
import { BadgeCheck, BarChart3, Clapperboard, Clock, Eye, Heart, House, LayoutDashboard, LogOut, MessageCircle, Pencil, Plus, Radio, Rocket, ShieldAlert, Table2, TriangleAlert, UserRound, Users } from 'lucide-react';
import { live } from '@/api/live';
import { studioApi, type Overview, type StudioProfile, type StudioTitleItem } from '@/api/creators';
import { useApi } from '@/hooks/useApi';
import { useLive } from '@/hooks/useLive';
import { useI18n } from '@/i18n/I18nProvider';
import { useCreatorsText } from '@/i18n/creators';
import { useSession, useSignOut } from '@/lib/session';
import { CreatorAvatar, CreatorName, accentOf, useCreatorError } from '@/components/creators/parts';
import { HoursMap, LineChart } from '@/components/studio/Charts';
import { ProfileForm } from '@/components/studio/ProfileForm';
import { StatusChip } from '@/components/studio/StatusChip';
import { useBytes } from '@/components/studio/common';
import { LoadError, NeedsAccount } from '@/components/shop/common';
import { Alert, Empty, PageLoader, Spinner, useToast } from '@/components/ui/Feedback';
import { LangToggle } from '@/components/ui/LangToggle';
import { Logo } from '@/components/ui/Logo';

export interface StudioContext {
  profile: StudioProfile;
  genres: string[];
  maxFileBytes: number;
  reload: () => Promise<void>;
}
export const useStudio = () => useOutletContext<StudioContext>();

export function StudioShell() {
  const t = useCreatorsText().studio;
  const { t: common } = useI18n();
  const signOut = useSignOut();
  const link = ({ isActive }: { isActive: boolean }) => `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition ${isActive ? 'bg-orange/15 text-ink' : 'text-ink-muted hover:text-ink'}`;
  const items = [
    { to: '/studio', end: true, icon: LayoutDashboard, label: t.dashboard },
    { to: '/studio/titles', icon: Clapperboard, label: t.titles },
    { to: '/studio/profile', icon: UserRound, label: t.profile },
    { to: '/app', icon: House, label: t.browse },
  ];
  return (
    <div className="relative isolate min-h-screen">
      <div className="aurora" aria-hidden="true"><div className="aurora-grid" /></div>
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-void/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:px-8">
          <div className="flex items-center gap-3">
            <Logo to="/studio" compact />
            <span className="hidden font-hud text-xs uppercase tracking-[0.2em] text-plasma lg:block">{t.console}</span>
          </div>
          <nav className="flex items-center sm:gap-1">
            {items.map(({ to, end, icon: Icon, label }) => <NavLink key={to} to={to} end={end} className={link} aria-label={label} title={label}><Icon className="h-4 w-4" /><span className="hidden md:inline">{label}</span></NavLink>)}
          </nav>
          <div className="flex items-center gap-2">
            <LangToggle />
            <button type="button" onClick={() => void signOut()} className="grid h-10 w-10 place-items-center rounded-xl border border-edge text-ink-muted hover:text-magenta" aria-label={common.app.signOut}><LogOut className="h-4 w-4 rtl:-scale-x-100" /></button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8"><NeedsAccount><StudioGate /></NeedsAccount></main>
    </div>
  );
}

/** Before the studio's pages: joining, then building the profile. */
function StudioGate() {
  useLive();
  return live.me?.roles.includes('CREATOR') ? <WithProfile /> : <div className="mx-auto max-w-2xl"><JoinCard /></div>;
}

/** Any account can open a studio; an admin checks it before anything appears. */
export function JoinCard({ className = '' }: { className?: string }) {
  const t = useCreatorsText();
  const errorOf = useCreatorError();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const joined = !!live.me?.roles.includes('CREATOR');
  const open = async () => {
    if (joined || !live.signedIn) return navigate('/studio');
    setBusy(true);
    setError(undefined);
    try {
      await studioApi.join();
      navigate('/studio');
    } catch (e) {
      setError(errorOf(e).text);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={`panel flex flex-wrap items-center gap-4 p-5 ${className}`} data-testid="join-studio">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#8B5CF6]/20 text-[#B79CFF]"><Clapperboard className="h-6 w-6" /></span>
      <div className="min-w-[12rem] flex-1">
        <h2 className="font-extrabold">{joined ? t.myStudio : t.join.title}</h2>
        {!joined && <p className="mt-1 text-sm text-ink-muted">{t.join.copy}</p>}
        {error && <p className="mt-2 text-sm font-semibold text-magenta" role="alert">{error}</p>}
      </div>
      <button type="button" className="btn-primary" disabled={busy} onClick={() => void open()}>{busy ? <Spinner className="text-void" /> : t.join.button}</button>
    </section>
  );
}

function WithProfile() {
  const t = useCreatorsText();
  const { account } = useSession();
  const toast = useToast();
  // Looks now and then for the admin's answer.
  const { data, error, reload } = useApi(() => studioApi.profile(), [], 30_000);
  if (!data) return error ? <LoadError retry={reload} /> : <PageLoader />;
  if (!data.profile) {
    return (
      <div data-testid="studio-apply">
        <p className="hud-label">{t.studio.apply.kicker}</p>
        <h1 className="mt-1 font-display text-3xl font-black sm:text-4xl">{t.studio.apply.title(account?.name.split(' ')[0] ?? '')}</h1>
        <p className="mb-8 mt-2 text-ink-muted">{t.studio.apply.copy}</p>
        <ProfileForm profile={null} submit={t.studio.apply.send} onSaved={() => { toast(t.studio.apply.sent); void reload(); window.scrollTo(0, 0); }} />
      </div>
    );
  }
  const context: StudioContext = { profile: data.profile, genres: data.genres, maxFileBytes: data.limits.maxFileBytes, reload };
  return <Outlet context={context} />;
}

/** What stands between the creator and publishing, if anything. */
export function StudioNotice() {
  const t = useCreatorsText().studio;
  const { profile } = useStudio();
  if (profile.status === 'approved') return null;
  const n = {
    pending: { icon: Clock, tone: 'text-plasma', title: t.pending.title, copy: t.pending.copy },
    rejected: { icon: TriangleAlert, tone: 'text-magenta', title: t.rejected.title, copy: profile.reason },
    suspended: { icon: ShieldAlert, tone: 'text-magenta', title: t.suspended.title, copy: [t.suspended.copy, profile.reason].filter(Boolean).join(' ') },
  }[profile.status];
  return (
    <section className="panel-glow mb-8 flex flex-wrap items-center gap-4 p-5 sm:p-6" data-testid="studio-notice">
      <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/[0.06] ${n.tone}`}><n.icon className="h-7 w-7" /></span>
      <div className="min-w-[13rem] flex-1">
        <h2 className="font-display text-xl font-black">{n.title}</h2>
        <p dir="auto" className="mt-1 whitespace-pre-line text-start text-ink-muted">{n.copy}</p>
      </div>
      {profile.status === 'rejected' && <Link to="/studio/profile" className="btn-primary"><Pencil className="h-4 w-4" /> {t.rejected.button}</Link>}
    </section>
  );
}

// ── Dashboard ────────────────────────────────────────────────────────────

export function StudioHome() {
  const t = useCreatorsText().studio;
  const { num } = useI18n();
  const { profile } = useStudio();
  const [days, setDays] = useState(28);
  const { data, error, reload } = useApi(() => studioApi.overview(days), [days], 30_000);
  return (
    <div>
      <StudioNotice />
      <header className="flex flex-wrap items-center gap-4">
        <CreatorAvatar creator={profile} size={72} />
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="font-display text-2xl font-black sm:text-3xl">{t.hello(profile.name)}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
            <span dir="ltr" className="font-hud" style={{ color: accentOf(profile) }}>@{profile.handle}</span>
            {data && <span className="flex items-center gap-1.5"><Radio className={`h-4 w-4 ${data.now.watching ? 'animate-flicker text-mint' : ''}`} /> {t.watching(num(data.now.watching))}</span>}
            {profile.trusted && <span className="flex items-center gap-1.5 text-mint"><BadgeCheck className="h-4 w-4" /> {t.trusted}</span>}
          </p>
        </div>
        <Link to="/studio/titles/new" className="btn-primary"><Plus className="h-4 w-4" /> {t.newTitle}</Link>
      </header>
      {data ? <Numbers data={data} days={days} setDays={setDays} /> : error ? <div className="mt-8"><LoadError retry={reload} /></div> : <PageLoader />}
    </div>
  );
}

const Box = ({ title, copy, action, children, className = '' }: { title: string; copy?: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`panel min-w-0 p-5 ${className}`}>
    <div className="mb-4 flex items-start justify-between gap-3"><div><h2 className="font-extrabold">{title}</h2>{copy && <p className="mt-0.5 text-sm text-ink-muted">{copy}</p>}</div>{action}</div>
    {children}
  </section>
);

function Numbers({ data: d, days, setDays }: { data: Overview; days: number; setDays: (n: number) => void }) {
  const all = useCreatorsText();
  const t = all.studio;
  const { num, lang } = useI18n();
  const bytes = useBytes();
  const [asTable, setAsTable] = useState(false);
  const pct = (x: number) => num(x, { style: 'percent', maximumFractionDigits: 0 });
  const whole = (n: number) => num(n, { maximumFractionDigits: n < 10 ? 1 : 0 });
  const day = (iso: string) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(Date.parse(iso));
  const change = (now: number, before: number) => (before ? num(now / before - 1, { style: 'percent', maximumFractionDigits: 0, signDisplay: 'always' }) : null);
  const tiles = [
    { label: t.views, value: num(d.period.views), delta: change(d.period.views, d.previous.views) },
    { label: t.viewers, value: num(d.period.viewers) },
    { label: t.hours, value: whole(d.period.watchHours), delta: change(d.period.watchHours, d.previous.watchHours) },
    { label: t.newFollowers, value: num(d.period.newFollowers) },
  ];
  const full = Math.min(1, d.storage.usedBytes / d.storage.quotaBytes);
  const middle = d.retention.find((r) => r.at === 50);
  return (
    <>
      <section className="glass-edge mt-6 flex flex-wrap items-center gap-x-8 gap-y-4 p-5">
        <div className="min-w-[15rem] flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-display text-xl font-black"><span className="font-hud text-xs text-ink-muted">{t.level} {num(d.level.number)}</span> {t.levels[d.level.key]}</p>
            <p className="text-sm text-plasma">{d.level.next ? t.levelNext(num(d.level.next.at - d.level.score), t.levels[d.level.next.key]) : t.levelTop}</p>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-plasma to-orange shadow-[0_0_14px_rgba(255,122,26,.8)]" style={{ width: `${Math.max(2, d.level.progress * 100)}%` }} /></div>
          <p className="mt-1.5 text-xs text-ink-muted">{t.levelHow}</p>
        </div>
        <dl className="flex flex-wrap gap-6">
          {([[Users, t.all.followers, d.allTime.followers], [Eye, t.all.views, d.allTime.views], [Heart, t.all.likes, d.allTime.likes], [MessageCircle, t.all.comments, d.allTime.comments]] as const).map(([Icon, label, n]) => (
            <div key={label}><dt className="flex items-center gap-1.5 text-xs text-ink-muted"><Icon className="h-3.5 w-3.5" /> {label}</dt><dd className="font-display text-xl font-black">{num(n)}</dd></div>
          ))}
        </dl>
      </section>

      <div className="mt-6 flex flex-wrap gap-2">{[7, 28, 90, 365].map((n) => <button key={n} type="button" aria-pressed={days === n} onClick={() => setDays(n)} className={`chip ${days === n ? 'chip-on' : ''}`}>{t.range(n)}</button>)}</div>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((x) => (
          <div key={x.label} className="panel p-4">
            <p className="text-sm text-ink-muted">{x.label}</p>
            <p className="mt-1 font-display text-2xl font-black sm:text-3xl">{x.value}</p>
            {x.delta && <p className="mt-1 text-xs text-ink-muted">{t.versus(x.delta)}</p>}
          </div>
        ))}
      </div>

      {!d.allTime.views ? (
        <div className="mt-6"><Empty icon={<BarChart3 className="h-7 w-7" />} title={t.noData} action={d.allTime.titles ? undefined : <Link to="/studio/titles/new" className="btn-primary"><Rocket className="h-4 w-4" /> {t.newTitle}</Link>} /></div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Box className="lg:col-span-2" title={t.daily} action={<button type="button" className="chip" onClick={() => setAsTable(!asTable)}><Table2 className="h-4 w-4" /> {asTable ? t.chart : t.table}</button>}>
            {asTable ? (
              <div className="slim-scroll max-h-56 overflow-y-auto">
                <table className="w-full text-start text-sm">
                  <thead className="sticky top-0 bg-panel text-ink-muted"><tr>{[t.date, t.views, t.hours, t.newFollowers].map((h) => <th key={h} className="py-1.5 text-start font-semibold">{h}</th>)}</tr></thead>
                  <tbody>{[...d.series].reverse().map((x) => <tr key={x.date} className="border-t border-white/[0.06]"><td className="py-1.5">{day(x.date)}</td><td>{num(x.views)}</td><td>{whole(x.watchHours)}</td><td>{num(x.followers)}</td></tr>)}</tbody>
                </table>
              </div>
            ) : (
              <LineChart label={t.daily} format={(n) => num(n, { notation: 'compact' })} points={d.series.map((x) => ({ label: day(x.date), value: x.views, text: t.viewsAt(num(x.views)) }))} />
            )}
          </Box>
          {!!d.retention.length && (
            <Box title={t.retention} copy={t.retentionCopy}>
              <LineChart label={t.retention} max={1} format={pct} points={d.retention.map((r) => ({ label: pct(r.at / 100), value: r.share, text: pct(r.share) }))} />
              {middle && <p className="mt-3 text-sm font-bold text-plasma">{t.retentionAt(pct(middle.share), pct(0.5))}</p>}
            </Box>
          )}
          {!!d.hours.length && <Box title={t.best} copy={t.bestCopy}><HoursMap hours={d.hours} /></Box>}
          {!!d.topEpisodes.length && (
            <Box className="lg:col-span-2" title={t.top}>
              <ol className="space-y-3">
                {d.topEpisodes.map((e) => (
                  <li key={e.id}>
                    <Link to={`/studio/titles/${e.titleId}`} className="group block">
                      <span className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate font-bold group-hover:text-plasma"><bdi>{e.title}</bdi> · {all.workshop.episode(num(e.number))}{e.name && <> · <bdi>{e.name}</bdi></>}</span>
                        <span className="shrink-0 font-display font-black">{num(e.views)}</span>
                      </span>
                      <span className="mt-1 flex items-center gap-3"><span className="h-1.5 flex-1 rounded-full bg-white/[0.06]"><span className="block h-full rounded-full bg-orange" style={{ width: `${(e.views / d.topEpisodes[0]!.views) * 100}%` }} /></span><span className="text-xs text-ink-muted">{t.finish(pct(e.completion / 100))}</span></span>
                    </Link>
                  </li>
                ))}
              </ol>
            </Box>
          )}
        </div>
      )}
      <Box className="mt-4" title={t.storage} copy={t.storageOf(bytes(d.storage.usedBytes), bytes(d.storage.quotaBytes))}>
        <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${full > 0.9 ? 'bg-magenta' : 'bg-cyan'}`} style={{ width: `${Math.max(full ? 1 : 0, full * 100)}%` }} /></div>
      </Box>
    </>
  );
}

// ── Titles, profile ──────────────────────────────────────────────────────

export function StudioTitles() {
  const t = useCreatorsText();
  const { data, error, reload } = useApi(() => studioApi.titles(), [], 30_000);
  const add = <Link to="/studio/titles/new" className="btn-primary"><Plus className="h-4 w-4" /> {t.studio.newTitle}</Link>;
  if (!data) return error ? <LoadError retry={reload} /> : <PageLoader />;
  return (
    <div>
      <StudioNotice />
      <div className="mb-6 flex items-center justify-between gap-4"><h1 className="font-display text-3xl font-black">{t.studio.titles}</h1>{!!data.length && add}</div>
      {data.length ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{data.map((x) => <TitleItem key={x.id} title={x} />)}</div> : <Empty icon={<Clapperboard className="h-7 w-7" />} title={t.studio.noTitles} copy={t.studio.noTitlesCopy} action={add} />}
    </div>
  );
}

function TitleItem({ title: x }: { title: StudioTitleItem }) {
  const t = useCreatorsText();
  const { num } = useI18n();
  return (
    <Link to={`/studio/titles/${x.id}`} className="panel group flex gap-4 overflow-hidden p-3 transition duration-300 hover:-translate-y-1 hover:border-orange/50" data-testid="studio-title">
      <span className="holo relative block aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-xl bg-white/5">{x.coverUrl && <img src={x.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />}</span>
      <span className="flex min-w-0 flex-1 flex-col py-1">
        <span className="flex flex-wrap items-center gap-2"><StatusChip title={x} /><span className="text-xs text-ink-muted">{t.kinds[x.kind]}</span></span>
        <span className="mt-2 line-clamp-2 text-lg font-extrabold leading-snug group-hover:text-plasma"><bdi>{x.title}</bdi></span>
        {x.kind === 'series' && <span className="mt-1 text-sm text-ink-muted">{t.studio.episodesLive(num(x.liveEpisodes), num(x.episodeCount))}</span>}
        {x.waitingEpisodes > 0 && <span className="text-sm text-plasma">{t.studio.waiting(num(x.waitingEpisodes))}</span>}
        <span className="mt-auto flex gap-4 pt-2 text-sm text-ink-muted">
          {([[Eye, x.views, t.page.views], [Heart, x.likes, t.page.likes], [MessageCircle, x.comments, t.comments.title]] as const).map(([Icon, n, label]) => <span key={label} className="flex items-center gap-1.5" title={label}><Icon className="h-4 w-4" aria-label={label} /> {num(n)}</span>)}
        </span>
      </span>
    </Link>
  );
}

export function StudioProfilePage() {
  const t = useCreatorsText();
  const { profile, reload } = useStudio();
  const toast = useToast();
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="font-display text-3xl font-black"><CreatorName creator={{ ...profile, name: t.studio.profileTitle }} /></h1><p className="mt-1 text-ink-muted">{t.studio.profileCopy}</p></div>
        {profile.status === 'approved' && <Link to={`/app/creators/${profile.handle}`} className="btn-ghost"><Eye className="h-4 w-4" /> {t.workshop.open}</Link>}
      </div>
      {profile.status === 'rejected' && <div className="mb-6"><Alert>{profile.reason}</Alert></div>}
      {profile.status === 'suspended' ? <StudioNotice /> : <ProfileForm profile={profile} submit={profile.status === 'rejected' ? t.studio.apply.send : t.studio.save} onSaved={() => { toast(profile.status === 'rejected' ? t.studio.apply.sent : t.studio.saved); void reload(); }} />}
    </div>
  );
}
