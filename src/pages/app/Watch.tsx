// Licensed streaming pages, backed by the real Mangawy API:
// /app/title/:animeId (title page) and /app/title/:animeId/:episodeId (player).
// The catalogue pages (Series, Movies, Discover) are in Titles.tsx.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Lock, Play, Tv } from 'lucide-react';
import {
  LiveError,
  catalogApi,
  live,
  progressApi,
  streamApi,
  type AnimeDetails,
  type CastMember,
  type ContinueItem,
  type EpisodeItem,
  type PlaybackInfo,
  type TitleProgress,
} from '@/api/live';
import { useLive } from '@/hooks/useLive';
import { useI18n } from '@/i18n/I18nProvider';
import { signInForStreaming } from '@/lib/accountAuth';
import { useSession } from '@/lib/session';
import { clock, useStreamText } from '@/i18n/stream';
import { Alert, Empty, PageLoader, Spinner } from '@/components/ui/Feedback';
import { useTitlesText } from '@/i18n/titles';
import { Poster } from './Titles';
import { VideoPlayer } from '@/components/player/VideoPlayer';

// ── Streaming account ────────────────────────────────────────────────────

export function LiveSignIn() {
  const s = useStreamText();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  // Already signed in to the website: start from that account's email.
  const { account } = useSession();
  const [email, setEmail] = useState(account?.email ?? '');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (challenge) await live.signInTwoFactor(challenge, code);
      else if (mode === 'up') await live.register(username, email, password);
      else {
        const r = await signInForStreaming(email, password);
        if (r) setChallenge(r.twoFactor);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
      <form onSubmit={submit} className="panel mx-auto max-w-md p-6" data-testid="live-signin">
        <p className="hud-label">{s.kicker}</p>
        <h2 className="mt-1 text-xl font-black">{s.account.title}</h2>
        <p className="mt-2 text-sm text-ink-muted">{s.account.copy}</p>
        <div className="mt-5 space-y-3">
          {challenge ? (
              <label className="block">
                <span className="label">{s.account.code}</span>
                <input className="field" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required />
              </label>
          ) : (
              <>
                {mode === 'up' && (
                    <label className="block">
                      <span className="label">{s.account.username}</span>
                      <input className="field" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required minLength={3} />
                    </label>
                )}
                <label className="block">
                  <span className="label">{s.account.email}</span>
                  <input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </label>
                <label className="block">
                  <span className="label">{s.account.password}</span>
                  <input className="field" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={mode === 'up' ? 8 : 1} />
                </label>
              </>
          )}
          {error && <Alert>{error}</Alert>}
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? <Spinner className="text-void" /> : mode === 'up' && !challenge ? s.account.create : s.account.signIn}
          </button>
          {!challenge && (
              <button type="button" className="w-full text-sm font-bold text-cyan" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
                {mode === 'in' ? s.account.switchCreate : s.account.switchSignIn}
              </button>
          )}
        </div>
      </form>
  );
}

function AccountBar() {
  const s = useStreamText();
  const state = useLive();
  if (!state.startsWith('in:') || !live.me) return null;
  return (
      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
        <span>{s.account.signedInAs(live.me.profile?.displayName || live.me.user.username)}</span>
        <button type="button" className="font-bold text-cyan" onClick={() => void live.signOut()}>{s.account.signOut}</button>
      </div>
  );
}

// ── Catalogue ────────────────────────────────────────────────────────────

/** The viewer's unfinished episodes (live progress), for Home and History. */
export function LiveContinue({ title }: { title: string }) {
  const s = useStreamText();
  const state = useLive();
  const [cont, setCont] = useState<ContinueItem[]>([]);
  useEffect(() => {
    if (state.startsWith('in:')) progressApi.continue().then((r) => setCont(r.items), () => setCont([]));
    else setCont([]);
  }, [state]);
  if (!cont.length) return null;
  return (
      <section className="mt-10" data-testid="continue-watching">
        <h2 className="mb-3 font-display text-2xl font-black">{title}</h2>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {cont.map((c) => (
              <Link key={c.animeId} to={c.episodeId ? `/app/title/${c.animeId}/${c.episodeId}` : `/app/title/${c.animeId}`} className="panel min-w-[220px] p-3 transition hover:border-orange/50">
                <p className="truncate font-bold">{c.animeTitle}</p>
                <p className="text-xs text-ink-muted">{c.episodeNumber != null ? s.episode(c.episodeNumber) : ''} · {clock(c.positionSeconds)}</p>
                <div className="mt-2 h-1 rounded-full bg-white/10"><div className="h-1 rounded-full bg-orange" style={{ width: `${c.completionPercentage}%` }} /></div>
              </Link>
          ))}
        </div>
      </section>
  );
}

// ── Title page ───────────────────────────────────────────────────────────

export function StreamTitle() {
  const { animeId = '' } = useParams();
  const s = useStreamText();
  const tt = useTitlesText();
  const { lang } = useI18n();
  const state = useLive();
  const [anime, setAnime] = useState<AnimeDetails | null>(null);
  const [episodes, setEpisodes] = useState<EpisodeItem[]>([]);
  const [progress, setProgress] = useState<TitleProgress | null>(null);
  const [cast, setCast] = useState<CastMember[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCast([]);
    catalogApi.cast(animeId).then((r) => setCast(r.items), () => setCast([]));
  }, [animeId]);

  useEffect(() => {
    Promise.all([catalogApi.anime(animeId, lang), catalogApi.episodes(animeId, lang)]).then(
        ([a, e]) => {
          setAnime(a);
          setEpisodes(e.items);
        },
        (e) => setError((e as Error).message),
    );
  }, [animeId, lang]);

  useEffect(() => {
    if (state.startsWith('in:')) progressApi.anime(animeId).then(setProgress, () => setProgress(null));
  }, [animeId, state]);

  if (error) return <Alert>{error}</Alert>;
  if (!anime) return <PageLoader />;
  // Episodes are chosen in the player; this page only starts the first one, or
  // the one the viewer stopped at.
  const resumeId = progress?.current?.episodeId ?? episodes.find((e) => e.hasVideo)?.id;
  const isMovie = anime.kind === 'movie';

  return (
      <div>
        {anime.bannerUrl && <img src={anime.bannerUrl} alt="" className="-mt-2 mb-6 h-40 w-full rounded-2xl object-cover opacity-70 sm:h-56" />}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[220px_1fr]">
          <div className="mx-auto w-44 md:w-full"><Poster card={anime} /></div>
          <div>
            <p className="hud-label">{[tt.kinds[anime.kind] ?? anime.format, anime.seasonYear, ...anime.genres.map((g) => g.name)].filter(Boolean).join(' · ')}</p>
            <h1 className="mt-1 font-display text-3xl font-black">{anime.title}</h1>
            {anime.originalTitle && <p className="text-ink-muted">{anime.originalTitle}</p>}
            {!!anime.studios?.length && (
                <p className="mt-1 text-sm text-ink-muted">
                  {s.studio}: {anime.studios.join(lang === 'ar' ? '، ' : ', ')}
                </p>
            )}
            {anime.nextEpisode && <p className="mt-1 text-sm text-orange">{s.nextEpisode(anime.nextEpisode.number, new Date(anime.nextEpisode.airsAt).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>}
            {anime.synopsis && <p className="mt-4 max-w-3xl whitespace-pre-line text-ink-muted">{anime.synopsis}</p>}
            {!!anime.themes?.length && (
                <div className="mt-4 flex flex-wrap gap-1.5" aria-label={tt.themes}>
                  {anime.themes.slice(0, 12).map((x) => (
                      <Link key={x} to={`/app/discover?by=genres&themes=${encodeURIComponent(x)}`} className="rounded-full border border-edge px-2.5 py-0.5 text-xs text-ink-muted hover:border-cyan/50 hover:text-cyan">{x}</Link>
                  ))}
                </div>
            )}
            {resumeId ? (
                <Link to={`/app/title/${anime.id}/${resumeId}`} className="btn-primary mt-6" data-testid="title-play">
                  <Play className="h-4 w-4" /> {progress?.current ? s.resume : isMovie ? tt.playMovie : s.play}
                </Link>
            ) : (
                <p className="mt-6 text-sm font-bold text-ink-dim">{s.noVideo}</p>
            )}
          </div>
        </div>

        <div className="mt-6"><AccountBar /></div>

        {cast.length > 0 && (
            <section className="mt-10" data-testid="cast">
              <h2 className="text-xl font-extrabold">{tt.cast}</h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {cast.map((c) => {
                  const va = c.voiceActors[0];
                  return (
                      <div key={c.id} className="panel flex items-center gap-3 p-2">
                        {c.imageUrl ? <img src={c.imageUrl} alt="" loading="lazy" className="h-14 w-11 rounded-lg object-cover" /> : <div className="h-14 w-11 rounded-lg bg-white/5" />}
                        <div className="min-w-0 flex-1">
                          <Link to={`/app/discover?by=character&v=${encodeURIComponent(c.name)}`} dir="auto" className="block truncate text-start font-bold hover:text-orange">{c.name}</Link>
                          {va && <Link to={`/app/discover?by=voiceActor&v=${encodeURIComponent(va.name)}`} dir="auto" className="block truncate text-start text-xs text-ink-muted hover:text-cyan">{va.name}</Link>}
                        </div>
                        {va?.imageUrl && <img src={va.imageUrl} alt="" loading="lazy" className="h-14 w-11 rounded-lg object-cover" />}
                      </div>
                  );
                })}
              </div>
            </section>
        )}

      </div>
  );
}

// ── Player page ──────────────────────────────────────────────────────────

export function StreamWatch() {
  const { animeId = '', episodeId = '' } = useParams();
  const state = useLive();
  if (state === 'loading') return <PageLoader />;
  if (!state.startsWith('in:')) return <div className="py-6"><LiveSignIn /></div>;
  return <Watch key={episodeId} animeId={animeId} episodeId={episodeId} />;
}

function Watch({ animeId, episodeId }: { animeId: string; episodeId: string }) {
  const s = useStreamText();
  const navigate = useNavigate();
  const [playback, setPlayback] = useState<PlaybackInfo | null>(null);
  const [startAt, setStartAt] = useState(0);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const sessionRef = useRef<string | null>(null);
  const lastSent = useRef(0);
  const { lang } = useI18n();
  // Titles in the reader's language (the playback API returns the stored ones).
  const [names, setNames] = useState<{ anime: string; kind: AnimeDetails['kind']; episodes: Map<string, string | null>; list: EpisodeItem[] } | null>(null);
  useEffect(() => {
    Promise.all([catalogApi.anime(animeId, lang), catalogApi.episodes(animeId, lang)]).then(
        ([a, e]) => setNames({ anime: a.title, kind: a.kind, episodes: new Map(e.items.map((x) => [x.id, x.title])), list: e.items }),
        () => setNames(null),
    );
  }, [animeId, lang]);

  const picker = names && !(names.kind === 'movie' && names.list.length <= 1) && (
      <EpisodePicker animeId={animeId} episodes={names.list} currentId={episodeId} />
  );

  const open = useCallback(
      async (opts: { assetId?: string; at?: number; signal?: AbortSignal } = {}) => {
        setError(null);
        try {
          const info = await streamApi.createSession({ episodeId, assetId: opts.assetId }, opts.signal);
          if (sessionRef.current && sessionRef.current !== info.session.id) void streamApi.end(sessionRef.current, 'REPLACED');
          sessionRef.current = info.session.id;
          setStartAt(opts.at ?? info.resume.positionSeconds);
          setPlayback(info);
        } catch (e) {
          if ((e as Error).name === 'AbortError') return;
          const le = e as LiveError;
          setError({ code: le.code, message: s.errors[le.code] ?? le.message });
        }
      },
      [episodeId, s.errors],
  );

  // Start; cancel the request and end the session when leaving.
  useEffect(() => {
    const ctrl = new AbortController();
    void open({ signal: ctrl.signal });
    return () => {
      ctrl.abort();
      if (sessionRef.current) void streamApi.end(sessionRef.current, 'LEFT_PAGE');
      sessionRef.current = null;
    };
  }, [open]);

  // Keep the session alive; a changed URL (near its hard expiry) reloads at the same spot.
  useEffect(() => {
    if (!playback) return;
    const id = window.setInterval(async () => {
      try {
        const next = await streamApi.refresh(playback.session.id);
        if (next.source.url !== playback.source.url) {
          const v = document.querySelector<HTMLVideoElement>('[data-testid="video-player"] video');
          setStartAt(v?.currentTime ?? 0);
          setPlayback(next);
        }
      } catch (e) {
        const le = e as LiveError;
        if (le.code === 'SESSION_EXPIRED') {
          const v = document.querySelector<HTMLVideoElement>('[data-testid="video-player"] video');
          void open({ at: v?.currentTime ?? 0 });
        } else if (le.status && le.status !== 0) {
          setPlayback(null);
          setError({ code: le.code, message: s.errors[le.code] ?? le.message });
        }
      }
    }, playback.session.refreshAfterSeconds * 1000);
    return () => window.clearInterval(id);
  }, [playback, open, s.errors]);

  const onProgress = useCallback(
      (pos: number, dur: number, final?: boolean) => {
        if (!final && Math.abs(pos - lastSent.current) < 2) return;
        lastSent.current = pos;
        void progressApi.update(episodeId, pos, dur, final).catch(() => undefined);
      },
      [episodeId],
  );

  const goNext = useCallback(() => {
    const next = playback?.navigation.nextEpisodeId;
    if (next) navigate(`/app/title/${animeId}/${next}`);
  }, [playback, navigate, animeId]);

  const onEnded = useCallback(() => {
    void progressApi.complete(episodeId).catch(() => undefined);
    if (playback?.navigation.nextEpisodeId) setCountdown(5);
  }, [episodeId, playback]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      goNext();
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [countdown, goNext]);

  if (error) {
    return (
        <div className="py-10">
          <Empty
              icon={error.code === 'SUBSCRIPTION_REQUIRED' ? <Lock className="h-6 w-6" /> : <Tv className="h-6 w-6" />}
              title={error.message}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Link to={`/app/title/${animeId}`} className="btn-ghost">{s.backToTitle}</Link>
                  {['STREAM_UNAVAILABLE', 'NETWORK', 'SESSION_EXPIRED'].includes(error.code) && <button type="button" className="btn-primary" onClick={() => void open()}>{s.player.retry}</button>}
                </div>
              }
          />
          {picker}
        </div>
    );
  }
  if (!playback) return <PageLoader />;

  return (
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <Link to={`/app/title/${animeId}`} className="hud-label hover:text-orange">{names?.anime ?? playback.anime.title}</Link>
            <h1 className="truncate text-xl font-black">
              {s.episode(playback.episode.number)}
              {(() => {
                const title = names?.episodes.get(playback.episode.id) ?? playback.episode.title;
                return title ? ` — ${title}` : '';
              })()}
            </h1>
          </div>
          <p className="text-xs text-ink-dim" data-testid="playback-source">
            {playback.source.provider.name} · {playback.source.protocol}
            {startAt > 1 ? ` · ${s.player.resumed(clock(startAt))}` : ''}
          </p>
        </div>
        {playback.source.protocol === 'EMBED' ? (
            <EmbedPlayer playback={playback} episodeId={episodeId} onNavigate={(id) => navigate(`/app/title/${animeId}/${id}`)} />
        ) : (
            <VideoPlayer
                playback={playback}
                startAt={startAt}
                onProgress={onProgress}
                onEnded={onEnded}
                onSessionExpired={(at) => void open({ at })}
                onFallback={async (reason, at) => {
                  try {
                    const info = await streamApi.fallback(playback.session.id, reason);
                    sessionRef.current = info.session.id;
                    setStartAt(at);
                    setPlayback(info);
                  } catch (e) {
                    const le = e as LiveError;
                    setError({ code: le.code, message: s.errors[le.code] ?? le.message });
                  }
                }}
                onSwitchSource={(assetId, at) => void open({ assetId, at })}
                onNavigate={(id) => navigate(`/app/title/${animeId}/${id}`)}
                overlay={
                  countdown !== null ? (
                      <div className="absolute inset-0 z-10 grid place-items-center bg-black/70">
                        <div className="text-center text-white">
                          <p className="text-lg font-extrabold">{s.player.nextIn(countdown)}</p>
                          <div className="mt-4 flex justify-center gap-2">
                            <button type="button" className="btn-ghost" onClick={() => setCountdown(null)}>{s.player.cancel}</button>
                            <button type="button" className="btn-primary" onClick={() => { setCountdown(null); goNext(); }}>{s.player.next}</button>
                          </div>
                        </div>
                      </div>
                  ) : null
                }
            />
        )}
        {picker}
      </div>
  );
}

// ── Episode picker ───────────────────────────────────────────────────────

/** Every episode of the series under the player, one season at a time. */
function EpisodePicker({ animeId, episodes, currentId }: { animeId: string; episodes: EpisodeItem[]; currentId: string }) {
  const s = useStreamText();
  const seasons = [...new Set(episodes.map((e) => e.seasonNumber))];
  const [season, setSeason] = useState(() => episodes.find((e) => e.id === currentId)?.seasonNumber ?? seasons[0]);
  const [progress, setProgress] = useState<TitleProgress | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const shown = episodes.filter((e) => e.seasonNumber === season);
  const byEpisode = new Map(progress?.episodes.map((p) => [p.episodeId, p]) ?? []);

  useEffect(() => {
    progressApi.anime(animeId).then(setProgress, () => setProgress(null));
  }, [animeId]);

  // Long series: bring the playing episode into view inside the list, without moving the page.
  useEffect(() => {
    const list = box.current;
    const now = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (list && now) list.scrollTop = now.offsetTop - (list.clientHeight - now.offsetHeight) / 2;
  }, [season]);

  if (!episodes.length) return null;
  return (
      <section className="mt-8" data-testid="episode-picker">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="me-2 text-xl font-extrabold">{s.episodes}</h2>
          {seasons.length > 1 && seasons.map((n) => (
              <button
                  key={n ?? 'none'}
                  type="button"
                  aria-pressed={n === season}
                  onClick={() => setSeason(n)}
                  className={`rounded-full border px-3 py-1 text-xs font-bold transition ${n === season ? 'border-orange bg-orange/15 text-orange' : 'border-edge text-ink-muted hover:border-orange/50'}`}
              >
                {n == null ? s.episodes : s.season(n)}
              </button>
          ))}
        </div>
        <div ref={box} className="relative mt-4 grid max-h-[26rem] grid-cols-1 gap-2 overflow-y-auto pe-1 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((e) => {
            const current = e.id === currentId;
            const p = byEpisode.get(e.id);
            const pct = p ? (p.completed ? 100 : p.completionPercentage) : 0;
            const row = (
                <div className={`flex h-full items-center gap-3 rounded-2xl border p-2.5 transition ${current ? 'border-orange bg-orange/10' : e.hasVideo ? 'border-white/10 bg-white/[0.04] hover:border-orange/50' : 'border-white/10 bg-white/[0.04] opacity-60'}`}>
                  <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl font-display font-black ${current ? 'bg-orange text-white' : 'bg-orange/10 text-orange'}`}>{e.number}</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{e.title ?? s.episode(e.number)}</p>
                    <p className="text-xs text-ink-muted">{e.durationSeconds ? clock(e.durationSeconds) : ''}</p>
                    {pct > 0 && <div className="mt-1 h-1 rounded-full bg-white/10"><div className="h-1 rounded-full bg-orange" style={{ width: `${pct}%` }} /></div>}
                  </div>
                  {current ? <span className="shrink-0 text-xs font-bold text-orange">{s.playing}</span> : p?.completed ? <CheckCircle2 className="h-5 w-5 shrink-0 text-mint" aria-label={s.watched} /> : e.hasVideo ? <Play className="h-4 w-4 shrink-0 text-orange" /> : <span className="shrink-0 text-xs text-ink-dim">{s.noVideo}</span>}
                </div>
            );
            return e.hasVideo && !current ? (
                <Link key={e.id} to={`/app/title/${animeId}/${e.id}`}>{row}</Link>
            ) : (
                <div key={e.id} aria-current={current || undefined}>{row}</div>
            );
          })}
        </div>
      </section>
  );
}

// ── Embed player ─────────────────────────────────────────────────────────

/**
 * Hosts whose player detects a sandboxed iframe and refuses to run.
 * These are loaded WITHOUT the sandbox attribute so their player can start.
 */
const SANDBOX_EXEMPT_HOSTS = [
  'garageband.rocks',
  'stellarconductornexus.com',
];

function isSandboxExempt(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return SANDBOX_EXEMPT_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

/**
 * An embed player page shown inside a frame. Trusted partner hosts
 * (SANDBOX_EXEMPT_HOSTS) are loaded without the sandbox attribute because
 * their player detects sandboxed environments and refuses to play. Other
 * partners keep the sandbox so they cannot navigate or read Mangawy's page.
 *
 * A visible "open in new tab" link is always shown: the browser silently
 * blocks framing for sites that send X-Frame-Options: DENY or CSP
 * frame-ancestors 'none', and there is no client-side way to detect that.
 */
function EmbedPlayer({ playback, episodeId, onNavigate }: { playback: PlaybackInfo; episodeId: string; onNavigate: (id: string) => void }) {
  const s = useStreamText();
  const [watched, setWatched] = useState(playback.resume.completed);
  const partner = playback.source.provider.name.replace(/^Official embed:\s*/i, '');
  const { previousEpisodeId, nextEpisodeId } = playback.navigation;
  const exempt = isSandboxExempt(playback.source.url);

  // The partner's player is another site: its playing time cannot be read. The
  // time spent on this page (while it is in front) goes to History instead, up
  // to 85% of the episode, so only "Mark as watched" finishes it.
  useEffect(() => {
    if (playback.resume.completed) return;
    const duration = playback.episode.durationSeconds ?? 0;
    let seconds = playback.resume.positionSeconds || 0;
    let lastSent = -1;
    const send = (final = false) => {
      const pos = Math.round(duration ? Math.min(seconds, duration * 0.85) : seconds);
      if (pos === lastSent) return;
      lastSent = pos;
      // Unknown length (0): the server never counts it as finished.
      void progressApi.update(episodeId, pos, duration, final).catch(() => undefined);
    };
    send();
    const tick = window.setInterval(() => {
      if (document.visibilityState === 'visible') seconds += 1;
    }, 1000);
    const beat = window.setInterval(() => send(), 15_000);
    const onHide = () => document.visibilityState === 'hidden' && send(true);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(beat);
      document.removeEventListener('visibilitychange', onHide);
      send(true);
    };
  }, [episodeId, playback.resume.completed, playback.resume.positionSeconds, playback.episode.durationSeconds]);

  return (
      <div>
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
          <iframe
              data-testid="embed-player"
              src={playback.source.url}
              title={playback.anime.title}
              className="absolute inset-0 h-full w-full border-0"
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture; clipboard-write"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              {...(exempt
                  ? {}
                  : {
                    sandbox:
                        'allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox allow-forms',
                  })}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="me-auto text-xs text-ink-dim">{s.player.embedNote(partner)}</p>
          <a
              className="btn-ghost"
              href={playback.source.url}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="embed-open-external"
          >
            <ExternalLink className="h-4 w-4" /> {s.player.openInNewTab}
          </a>
          {previousEpisodeId && (
              <button type="button" className="btn-ghost" onClick={() => onNavigate(previousEpisodeId)}>{s.player.previous}</button>
          )}
          <button
              type="button"
              className="btn-ghost"
              disabled={watched}
              onClick={() => void progressApi.complete(episodeId).then(() => setWatched(true), () => undefined)}
          >
            {watched ? s.player.watched : s.player.markWatched}
          </button>
          {nextEpisodeId && (
              <button type="button" className="btn-primary" onClick={() => onNavigate(nextEpisodeId)}>{s.player.next}</button>
          )}
        </div>
      </div>
  );
}