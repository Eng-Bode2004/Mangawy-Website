import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Camera, LogOut, Play, Store, Trash2 } from 'lucide-react';
import { api, shopApi } from '@/api';
import { ANIME, MANGA, animeById } from '@/data/catalog';
import { live } from '@/api/live';
import { JoinCard } from '@/pages/studio/Studio';
import { levelFor } from '@/data/ranking';
import { useI18n } from '@/i18n/I18nProvider';
import { useSession, useSignOut } from '@/lib/session';
import { useArena } from '@/lib/arena';
import { useProgress } from '@/lib/progress';
import { useArenaText } from '@/i18n/arena';
import { shrinkImage } from '@/lib/images';
import { useShoppingText } from '@/i18n/shopping';
import { NeedsAccount, useShopError } from '@/components/shop/common';
import { Avatar } from '@/components/app/Avatar';
import { Character } from '@/components/tour/Crew';
import { useTourText } from '@/i18n/tour';
import { tour } from '@/lib/tour';
import { AnimeCard, SectionTitle } from '@/components/app/TitleCards';
import { Field, TextInput } from '@/components/ui/Field';
import { Alert, Spinner, useToast } from '@/components/ui/Feedback';

const BADGES = ['👒', '⚔️', '🔥', '🌸', '🐉', '🍥', '🏴‍☠️', '🎧'];

/** Plays the welcome tour again. */
function CrewCard() {
  const x = useTourText().replay;
  return (
    <section className="panel mt-10 flex flex-col overflow-hidden px-6 pt-6 sm:flex-row sm:items-end sm:gap-6 sm:pt-4">
      <div className="flex-1 sm:self-center sm:pb-4">
        <h2 className="font-display text-xl font-black">{x.title}</h2>
        <p className="mt-1 text-ink-muted">{x.copy}</p>
        <button type="button" className="btn-ghost mt-4" onClick={() => tour.play('fan')} data-testid="tour-replay"><Play className="h-4 w-4" /> {x.button}</button>
      </div>
      <div className="mt-4 flex justify-center sm:mt-0">
        <Character id="hana" mood="happy" className="-me-6 h-32 w-auto" />
        <Character id="mawy" className="relative z-10 h-36 w-auto" />
        <Character id="ryu" className="-ms-6 h-32 w-auto" />
      </div>
    </section>
  );
}

/** Any account can open a shop; an admin checks it before it appears. */
function OpenShop() {
  const s = useShoppingText().open;
  const errorOf = useShopError();
  const { account, setAccount } = useSession();
  const navigate = useNavigate();
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const open = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await shopApi.becomeMerchant();
      await api.setRole('merchant');
      if (account) setAccount({ ...account, role: 'merchant' });
      navigate('/merchant');
    } catch (e) {
      if (live.signedIn) setError(errorOf(e).text);
      setAsked(true);
      setBusy(false);
    }
  };
  if (asked && !live.signedIn) return <section className="mt-10"><NeedsAccount>{null}</NeedsAccount></section>;
  return (
    <section className="panel mt-10 flex flex-wrap items-center gap-4 p-5">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-orange/15 text-orange"><Store className="h-6 w-6" /></span>
      <div className="min-w-[12rem] flex-1">
        <h2 className="font-extrabold">{s.title}</h2>
        <p className="mt-1 text-sm text-ink-muted">{s.copy}</p>
        {error && <p className="mt-2 text-sm font-semibold text-magenta" role="alert">{error}</p>}
      </div>
      <button type="button" className="btn-primary" disabled={busy} onClick={() => void open()}>{busy ? <Spinner className="text-void" /> : s.button}</button>
    </section>
  );
}

export function Profile() {
  const { t, num, date } = useI18n();
  const toast = useToast();
  const { account, setAccount } = useSession();
  const signOut = useSignOut();
  const { progress, version } = useProgress();
  void version;
  const { me } = useArena();
  const { profile: at } = useArenaText();
  const [name, setName] = useState(account?.name ?? '');
  const [status, setStatus] = useState(account?.status ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  if (!account) return null;

  const lv = levelFor(me?.xp ?? 0);
  const earned = new Set(me?.badges.filter((b) => b.earned).map((b) => b.emoji));
  const badges = [...new Set([...BADGES, ...earned])];
  const watchlist = progress.data.watchlist.map(animeById).filter((a) => a !== undefined);
  const ratings = Object.entries(progress.data.ratings);

  const save = async (patch: Parameters<typeof api.updateProfile>[0], message = t.profile.saved) => {
    setBusy(true);
    setError(undefined);
    try {
      setAccount(await api.updateProfile(patch));
      toast(message);
    } catch {
      setError(t.common.error);
    } finally {
      setBusy(false);
    }
  };

  const onPhoto = async (file?: File) => {
    if (!file) return;
    try {
      await save({ photo: await shrinkImage(file, 320) }, t.profile.photoSaved);
    } catch {
      setError(t.profile.photoError);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError(t.auth.errName);
    void save({ name, status });
  };

  const stats = [
    [t.profile.stats.episodes, me?.stats.episodes],
    [at.movies, me?.stats.movies],
    [at.duels, me?.stats.duels.won],
    [t.profile.stats.xp, me?.xp],
  ] as const;

  return (
    <div>
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.06]">
        <img src="/art/profile_banner.jpg" alt="" className="h-40 w-full object-cover opacity-70 sm:h-52" />
        <div className="absolute inset-0 bg-gradient-to-t from-void to-transparent" />
        <div className="relative -mt-16 flex flex-col gap-4 px-6 pb-6 sm:flex-row sm:items-end">
          <div className="relative w-fit">
            <Avatar account={account} size={112} />
            <label className="absolute bottom-1 start-1 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-orange text-void shadow-neon" aria-label={t.profile.changePhoto}>
              <Camera className="h-4 w-4" />
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => void onPhoto(e.target.files?.[0])} />
            </label>
          </div>
          <div className="flex-1">
            <h1 className="font-display text-3xl font-black">{account.name}</h1>
            <p className="text-ink-muted">{account.status || t.profile.noStatus}</p>
            <p className="mt-1 text-sm text-ink-dim">{me && `${lv.level.emoji} ${t.ranks[lv.level.tier]} · `}{t.profile.joined(date(account.createdAt))}</p>
          </div>
          {account.photo && (
            <button type="button" className="btn-ghost px-3 py-2 text-xs" disabled={busy} onClick={() => void save({ photo: undefined }, t.profile.photoRemoved)}>
              <Trash2 className="h-3.5 w-3.5" /> {t.profile.removePhoto}
            </button>
          )}
        </div>
      </section>

      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="panel p-4">
            <p className="label">{label}</p>
            <p className="font-display text-2xl font-black">{value === undefined ? '…' : num(value)}</p>
          </div>
        ))}
      </section>

      <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form onSubmit={submit} className="panel space-y-4 p-6">
          <h2 className="font-display text-xl font-black">{t.profile.edit}</h2>
          {error && <Alert>{error}</Alert>}
          <Field label={t.auth.name}><TextInput value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label={t.profile.status}><TextInput value={status} onChange={(e) => setStatus(e.target.value)} maxLength={80} placeholder={t.profile.statusPlaceholder} /></Field>
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? <Spinner className="text-void" /> : t.common.save}</button>
        </form>
        <div className="panel p-6">
          <h2 className="font-display text-xl font-black">{t.profile.badge}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t.profile.badgeCopy}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {badges.map((b) => (
              <button key={b} type="button" onClick={() => void save({ badge: b })} className={`grid h-12 w-12 place-items-center rounded-xl border text-2xl transition ${account.badge === b ? 'border-orange bg-orange/15 shadow-neon' : 'border-edge hover:border-white/30'}`} aria-pressed={account.badge === b}>
                {b}
              </button>
            ))}
          </div>
          {earned.size > 0 && <p className="mt-3 text-sm text-plasma">{t.profile.earned([...earned].join(' '))}</p>}
          <button type="button" onClick={() => void signOut()} className="btn-danger mt-8"><LogOut className="h-4 w-4 rtl:-scale-x-100" /> {t.app.signOut}</button>
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle title={t.profile.watchlist} />
        {watchlist.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{watchlist.map((a) => <AnimeCard key={a.id} anime={a} />)}</div>
        ) : (
          <p className="text-ink-muted">{t.profile.noWatchlist} <Link to="/app/series" className="font-bold text-plasma">{t.home.watch}</Link></p>
        )}
      </section>

      {ratings.length > 0 && (
        <section className="mt-10">
          <SectionTitle title={t.profile.ratings} />
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ratings.map(([id, stars]) => {
              const title = ANIME.find((a) => a.id === id)?.title ?? MANGA.find((m) => m.id === id)?.title ?? id;
              return (
                <li key={id} className="panel flex items-center justify-between p-3">
                  <span className="font-bold">{title}</span>
                  <span className="text-plasma">{'★'.repeat(stars)}<span className="text-ink-dim">{'★'.repeat(5 - stars)}</span></span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <CrewCard />
      {account.role !== 'merchant' && <OpenShop />}
      {account.role !== 'creator' && <JoinCard className="mt-4" />}
    </div>
  );
}
