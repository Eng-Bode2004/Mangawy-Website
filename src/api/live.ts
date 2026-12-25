// Client for the real Mangawy backend (catalogue, streaming, progress).
// Access token in memory; refresh token in localStorage.

export const API = ((import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1').replace(/\/+$/, '');
const REFRESH_KEY = 'mangawy_live_refresh';

export class LiveError extends Error {
  constructor(
      readonly code: string,
      message: string,
      readonly status: number,
      readonly details?: Record<string, unknown>,
      /** The form field the server blamed (email, username, password…). */
      readonly field?: string,
  ) {
    super(message);
  }
}

export interface LiveMe {
  user: { id: string; username: string; email: string | null; accountStatus: string };
  profile?: {
    displayName?: string | null;
    countryCode?: string | null;
    favoriteLanguage?: string | null;
    dateOfBirth?: string | null;
    gender?: 'MALE' | 'FEMALE' | 'UNSPECIFIED' | null;
  } | null;
  roles: string[];
  /** toursSeen is missing on older backends. */
  preferences?: { toursSeen?: string[] } | null;
}

interface Tokens {
  accessToken: string;
  refreshToken: string;
  me?: LiveMe;
}

export type AccountType = 'USER' | 'MERCHANT' | 'CREATOR';

type Listener = () => void;
/** `ended`: the server refused the sign-in. `offline`: it did not answer, so nothing is known. */
type Refreshed = 'ok' | 'ended' | 'offline';
/** A clear "no" from the API, rather than a busy (408, 429) or restarting (404 and 5xx from the host) server. */
const refused = (status: number) => [400, 401, 403].includes(status);

class LiveAccount {
  private access: string | null = null;
  private refreshing: Promise<Refreshed> | null = null;
  private restoring: Promise<void> | null = null;
  private listeners = new Set<Listener>();
  me: LiveMe | null = null;
  /** undefined until restore() finishes. */
  ready: boolean | undefined = undefined;
  /** Signed in on this device, but the server could not confirm it yet; restore() tries again. */
  offline = false;

  subscribe(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  private emit() {
    for (const l of this.listeners) l();
  }

  private store(t: Tokens) {
    this.access = t.accessToken;
    localStorage.setItem(REFRESH_KEY, t.refreshToken);
    if (t.me) this.me = t.me;
    this.emit();
  }

  private clear() {
    this.access = null;
    this.me = null;
    this.offline = false;
    localStorage.removeItem(REFRESH_KEY);
    this.emit();
  }

  /** The website's profile for this account: its email (Google accounts may have none) and kind. */
  get email() {
    return this.me ? (this.me.user.email ?? `${this.me.user.username}@google.mangawy`) : null;
  }
  get role() {
    if (this.me?.roles.includes('MERCHANT')) return 'merchant' as const;
    return this.isCreator ? ('creator' as const) : ('user' as const);
  }
  /** A shop owner can be a creator too. */
  get isCreator() {
    return !!this.me?.roles.includes('CREATOR');
  }

  get signedIn() {
    return !!this.me;
  }

  /** Signs in again from the stored token. Once, unless the server did not answer. */
  restore(): Promise<void> {
    if (this.ready && !this.offline) return Promise.resolve();
    this.restoring ??= (async () => {
      let offline = false;
      if (localStorage.getItem(REFRESH_KEY)) {
        const r = await this.refresh();
        offline = r === 'offline';
        if (r === 'ok') {
          try {
            this.me = await this.request<LiveMe>('GET', '/me');
          } catch (e) {
            // Only the server's "no" ends the sign-in, not a server that is restarting.
            offline = !(e instanceof LiveError && refused(e.status));
            if (!offline) this.clear();
          }
        }
      }
      this.offline = offline && !this.me;
      this.ready = true;
      this.restoring = null;
      this.emit();
    })();
    return this.restoring;
  }

  /** Single-flight token refresh. */
  private refresh(): Promise<Refreshed> {
    const run = async (): Promise<Refreshed> => {
      // Read here, not earlier: another tab may just have replaced it.
      const token = localStorage.getItem(REFRESH_KEY);
      if (!token) return 'ended';
      try {
        const res = await fetch(`${API}/auth/refresh`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refreshToken: token }), signal: AbortSignal.timeout(20_000) });
        if (res.ok) {
          this.store(await res.json());
          return 'ok';
        }
        if (!refused(res.status)) return 'offline';
        // Unless another tab has signed in again meanwhile.
        if (localStorage.getItem(REFRESH_KEY) === token) this.clear();
        return 'ended';
      } catch {
        return 'offline';
      }
    };
    // The tabs share one refresh token, and each use replaces it: one tab at a time.
    this.refreshing ??= (globalThis.navigator?.locks ? navigator.locks.request('mangawy_refresh', run) : run()).finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  async request<T>(method: string, path: string, body?: unknown, opts: { signal?: AbortSignal; auth?: boolean; keepalive?: boolean } = {}): Promise<T> {
    const res = await this.send(method, path, body, opts);
    const text = await res.text();
    const json = text ? (() => { try { return JSON.parse(text); } catch { return null; } })() : null;
    if (!res.ok) {
      const err = json?.error;
      if (!err && res.status >= 502) throw new LiveError('NETWORK', 'Mangawy servers are not responding right now.', res.status);
      throw new LiveError(err?.code ?? 'ERROR', err?.message ?? `Request failed (${res.status})`, res.status, err?.details, err?.field);
    }
    return json as T;
  }

  /** The answer as it comes (a picture, or live updates), signed in like request(). */
  async open(path: string, signal?: AbortSignal): Promise<Response> {
    const res = await this.send('GET', path, undefined, { signal });
    if (!res.ok) throw new LiveError('ERROR', `Request failed (${res.status})`, res.status);
    return res;
  }

  private async send(method: string, path: string, body: unknown, opts: { signal?: AbortSignal; auth?: boolean; keepalive?: boolean }): Promise<Response> {
    // A picture is sent as it is; anything else as JSON.
    const file = body instanceof Blob ? body : null;
    const send = () =>
        fetch(`${API}${path}`, {
          method,
          signal: opts.signal,
          keepalive: opts.keepalive,
          headers: { 'content-type': file ? file.type || 'application/octet-stream' : 'application/json', ...(opts.auth !== false && this.access ? { authorization: `Bearer ${this.access}` } : {}) },
          body: file ?? (body === undefined ? undefined : JSON.stringify(body)),
        });
    let res: Response;
    try {
      res = await send();
      if (res.status === 401 && opts.auth !== false) {
        const r = await this.refresh();
        if (r === 'ok') res = await send();
        else if (r === 'offline') throw new LiveError('NETWORK', 'Mangawy servers are not responding right now.', 0);
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError' || e instanceof LiveError) throw e;
      throw new LiveError('NETWORK', 'Mangawy servers are not reachable. Check your connection.', 0);
    }
    return res;
  }

  async signIn(email: string, password: string): Promise<{ twoFactor: string } | null> {
    const r = await this.request<Tokens | { twoFactorRequired: true; challengeToken: string }>('POST', '/auth/login', { email, password, deviceName: 'Mangawy website' }, { auth: false });
    if ('twoFactorRequired' in r) return { twoFactor: r.challengeToken };
    this.store(r);
    this.me ??= await this.request<LiveMe>('GET', '/me');
    this.emit();
    return null;
  }

  async signInTwoFactor(challengeToken: string, code: string) {
    this.store(await this.request<Tokens>('POST', '/auth/login/2fa', { challengeToken, code, deviceName: 'Mangawy website' }, { auth: false }));
    this.me = await this.request<LiveMe>('GET', '/me');
    this.emit();
  }

  /** Loads the account again (its roles changed). */
  async reload() {
    this.me = await this.request<LiveMe>('GET', '/me');
    this.emit();
  }

  async register(username: string, email: string, password: string, accountType: AccountType = 'USER', displayName?: string) {
    this.store(await this.request<Tokens>('POST', '/auth/register', { username, email, password, accountType, displayName, deviceName: 'Mangawy website' }, { auth: false }));
    // Signed in right away: load the account so every page sees it.
    this.me ??= await this.request<LiveMe>('GET', '/me');
    this.emit();
  }

  /** Sign up or log in with a Google ID token (from Google's button). A new account gets `accountType`. */
  async signInWithGoogle(idToken: string, language: string, accountType: AccountType = 'USER'): Promise<{ twoFactor: string } | { isNewUser: boolean }> {
    const r = await this.request<(Tokens & { isNewUser?: boolean }) | { twoFactorRequired: true; challengeToken: string }>(
      'POST',
      '/auth/oauth/google',
      { idToken, accountType, language, deviceName: 'Mangawy website' },
      { auth: false },
    );
    if ('twoFactorRequired' in r) return { twoFactor: r.challengeToken };
    this.store(r);
    this.me ??= await this.request<LiveMe>('GET', '/me');
    this.emit();
    return { isNewUser: !!r.isNewUser };
  }

  /** Saves the sign-up profile answers (country, favourite language, birth date, gender). */
  async updateProfile(patch: { countryCode?: string; favoriteLanguage?: string; dateOfBirth?: string; gender?: 'MALE' | 'FEMALE' | 'UNSPECIFIED' }) {
    const r = await this.request<{ profile?: LiveMe['profile'] } & NonNullable<LiveMe['profile']>>('PATCH', '/me/profile', patch);
    if (this.me) this.me = { ...this.me, profile: { ...this.me.profile, ...(r.profile ?? r) } };
    this.emit();
  }

  /** Remembers for the account that a welcome tour was seen. */
  async tourSeen(tourSeen: 'fan' | 'shop') {
    const preferences = await this.request<LiveMe['preferences']>('PATCH', '/me/preferences', { tourSeen });
    if (this.me) this.me = { ...this.me, preferences };
  }

  /** True when the sign-up profile questions still need answers. */
  get needsProfile() {
    const p = this.me?.profile;
    return !!this.me && !(p?.countryCode && p.favoriteLanguage && p.dateOfBirth && p.gender);
  }

  /** Forgot password: emailed code → short-lived reset token → new password (signs out every device). */
  async sendResetCode(email: string) {
    await this.request('POST', '/auth/code/send', { email, purpose: 'PASSWORD_RESET' }, { auth: false });
  }

  async verifyResetCode(email: string, code: string) {
    return (await this.request<{ token: string }>('POST', '/auth/code/verify', { email, code, purpose: 'PASSWORD_RESET' }, { auth: false })).token;
  }

  async resetPassword(token: string, password: string) {
    await this.request('POST', '/auth/password/reset', { token, password }, { auth: false });
  }

  async signOut() {
    try {
      await this.request('POST', '/auth/logout', {});
    } catch {
      // Signing out locally is enough if the server is unreachable.
    }
    this.clear();
  }
}

export const live = new LiveAccount();

// ── Types returned by the API ────────────────────────────────────────────

export interface AnimeCard {
  id: string;
  title: string;
  originalTitle: string | null;
  format: string;
  status: string;
  season: string | null;
  seasonYear: number | null;
  episodeCount: number | null;
  averageScore: number | null;
  coverUrl: string | null;
  genres: { name: string; slug: string }[];
  /** movie | series (TV, OVA, ONA, specials) | other (music videos). */
  kind: TitleKind;
  /** Episodes (or the film) that can be watched now. */
  playableEpisodes: number;
  /** Who made it, for titles published by a creator on Mangawy (missing on older backends). */
  creator?: { handle: string; name: string; verified: boolean } | null;
}

export type TitleKind = 'movie' | 'series' | 'music';

export interface AnimeDetails extends AnimeCard {
  synopsis: string | null;
  bannerUrl: string | null;
  studios?: string[];
  themes?: string[];
  nextEpisode?: { number: number; airsAt: string } | null;
  seasons: { id: string; number: number; title: string | null; publishedEpisodes: number }[];
}

export interface EpisodeItem {
  id: string;
  seasonId: string;
  seasonNumber: number | null;
  number: number;
  title: string | null;
  synopsis: string | null;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
  hasVideo: boolean;
  audioLanguages: string[];
}

export interface Quality {
  label: string;
  height: number | null;
  width: number | null;
  bandwidth: number | null;
}

export interface SourceSummary {
  assetId: string;
  provider: { id: string; name: string };
  protocol: 'HLS' | 'DASH' | 'MP4' | 'EMBED' | 'OTHER';
  resolution: string | null;
  qualities: Quality[];
  audioLanguages: { code: string; label: string }[];
  primaryLanguage: string;
}

export interface PlaybackInfo {
  session: { id: string; status: string; expiresAt: string; urlExpiresAt: string; refreshAfterSeconds: number };
  source: SourceSummary & { url: string; mimeType: string; expiresAt: string };
  alternatives: SourceSummary[];
  subtitles: { id: string; language: string; label: string; format: 'VTT'; url: string; isDefault: boolean; isOfficial: boolean }[];
  skip: { intro: { start: number; end: number } | null; outro: { start: number; end: number } | null };
  episode: { id: string; number: number; title: string | null; durationSeconds: number | null; seasonNumber: number };
  anime: { id: string; title: string };
  navigation: { previousEpisodeId: string | null; nextEpisodeId: string | null };
  resume: { positionSeconds: number; completed: boolean };
  access: { type: string; licenseId: string | null; country: string | null };
}

export interface TitleProgress {
  current: { episodeId: string | null; positionSeconds: number } | null;
  episodes: { episodeId: string; positionSeconds: number; durationSeconds: number; completionPercentage: number; completed: boolean }[];
}

export interface ContinueItem {
  animeId: string;
  animeTitle: string;
  episodeId: string | null;
  episodeNumber: number | null;
  positionSeconds: number;
  durationSeconds: number;
  completionPercentage: number;
}

const qs = (o: Record<string, string | number | undefined>) =>
    Object.entries(o)
        .filter(([, v]) => v !== undefined && v !== '')
        .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
        .join('&');

/** The parts of the Home page, as admins arrange them. */
export type HomeKey = 'spotlight' | 'ready' | 'creators' | 'series' | 'discover' | 'movies' | 'top' | 'genres' | 'manga' | 'shops';
/** `items`: the titles of a part that lists some. */
export interface HomePart {
  key: HomeKey;
  items?: AnimeCard[];
}

export const catalogApi = {
  /** The visible parts of the Home page, in order. */
  home: (lang: string, signal?: AbortSignal) => live.request<{ sections: HomePart[] }>('GET', `/catalog/home?lang=${lang}`, undefined, { signal, auth: false }),
  search: (q: { q?: string; sort?: string; genre?: string; kind?: TitleKind; available?: 'true'; year?: number; page?: number; limit?: number; lang: string }, signal?: AbortSignal) =>
      live.request<{ items: AnimeCard[]; total: number; pages: number }>('GET', `/catalog/anime?${qs(q)}`, undefined, { signal, auth: false }),
  genres: (lang: string) => live.request<{ items: { id: string; name: string; slug: string }[] }>('GET', `/catalog/genres?lang=${lang}`, undefined, { auth: false }),
  cast: (id: string) => live.request<{ items: CastMember[] }>('GET', `/catalog/anime/${id}/cast`, undefined, { auth: false }),
  anime: (id: string, lang: string) => live.request<AnimeDetails>('GET', `/catalog/anime/${id}?lang=${lang}`, undefined, { auth: false }),
  episodes: (id: string, lang: string) => live.request<{ items: EpisodeItem[] }>('GET', `/catalog/anime/${id}/episodes?lang=${lang}`, undefined, { auth: false }),
};

export const streamApi = {
  createSession: (body: { episodeId: string; assetId?: string; audioLanguage?: string }, signal?: AbortSignal) => live.request<PlaybackInfo>('POST', '/stream/sessions', body, { signal }),
  refresh: (id: string) => live.request<PlaybackInfo>('POST', `/stream/sessions/${id}/refresh`, {}),
  fallback: (id: string, reason: string) => live.request<PlaybackInfo>('POST', `/stream/sessions/${id}/fallback`, { reason }),
  end: (id: string, reason = 'USER_ENDED') => live.request('POST', `/stream/sessions/${id}/end`, { reason }, { keepalive: true }).catch(() => undefined),
};

export const progressApi = {
  update: (episodeId: string, positionSeconds: number, durationSeconds: number, keepalive = false) =>
      live.request('PUT', `/progress/episodes/${episodeId}`, { positionSeconds, durationSeconds, clientUpdatedAt: new Date().toISOString() }, { keepalive }),
  complete: (episodeId: string) => live.request('POST', `/progress/episodes/${episodeId}/complete`, {}),
  anime: (animeId: string) => live.request<TitleProgress>('GET', `/progress/anime/${animeId}`),
  continue: () => live.request<{ items: ContinueItem[] }>('GET', '/progress/continue'),
  history: () => live.request<{ items: HistoryItem[] }>('GET', '/progress/history'),
};

/** An episode watched lately (finished ones too), newest first. */
export interface HistoryItem {
  animeId: string;
  animeTitle: string;
  coverUrl: string | null;
  episodeId: string;
  episodeNumber: number;
  episodeTitle: string | null;
  positionSeconds: number;
  durationSeconds: number;
  completionPercentage: number;
  completed: boolean;
  watchedAt: string;
}

// ── Advanced discovery ───────────────────────────────────────────────────

export interface CastMember {
  id: string;
  name: string;
  nativeName: string | null;
  imageUrl: string | null;
  role: 'MAIN' | 'SUPPORTING' | 'BACKGROUND';
  voiceActors: { id: string; name: string; nativeName: string | null; imageUrl: string | null }[];
}

export interface DiscoverCard extends AnimeCard {
  studios: string[];
  themes: string[];
  match: { characters: { name: string; imageUrl: string | null; role: string; voiceActors: string[] }[]; storyScore: number | null } | null;
}

export interface DiscoverQuery {
  kind?: TitleKind;
  available?: 'true';
  q?: string;
  character?: string;
  voiceActor?: string;
  studio?: string;
  genres?: string;
  themes?: string;
  yearFrom?: number;
  yearTo?: number;
  description?: string;
  sort?: 'relevance' | 'popular' | 'score' | 'newest' | 'title';
  page?: number;
  limit?: number;
  lang: string;
}

export interface ImageMatch extends AnimeCard {
  match: { similarity: number; episode: number | null; atSeconds: number; sceneImageUrl: string };
}

export const discoverApi = {
  search: (q: DiscoverQuery, signal?: AbortSignal) =>
      live.request<{ items: DiscoverCard[]; total: number; pages: number; matched: { characters: string[]; voiceActors: string[] } }>('GET', `/catalog/discover?${qs(q as unknown as Record<string, string | number | undefined>)}`, undefined, { signal, auth: false }),
  characters: (q: string, signal?: AbortSignal) =>
      live.request<{ items: { id: string; name: string; nativeName: string | null; imageUrl: string | null; anime: { id: string; title: string }[] }[] }>('GET', `/catalog/discover/characters?q=${encodeURIComponent(q)}`, undefined, { signal, auth: false }),
  voiceActors: (q: string, signal?: AbortSignal) =>
      live.request<{ items: { id: string; name: string; nativeName: string | null; imageUrl: string | null; roles: number }[] }>('GET', `/catalog/discover/voice-actors?q=${encodeURIComponent(q)}`, undefined, { signal, auth: false }),
  studios: (q: string, signal?: AbortSignal) => live.request<{ items: { name: string; count: number }[] }>('GET', `/catalog/discover/studios?q=${encodeURIComponent(q)}`, undefined, { signal, auth: false }),
  themes: () => live.request<{ items: { name: string; count: number }[] }>('GET', '/catalog/discover/themes', undefined, { auth: false }),
  years: () => live.request<{ min: number; max: number }>('GET', '/catalog/discover/years', undefined, { auth: false }),
  /** Find the anime a screenshot comes from. */
  async image(file: Blob, lang: string) {
    let res: Response;
    try {
      res = await fetch(`${API}/catalog/discover/image?lang=${lang}`, { method: 'POST', headers: { 'content-type': file.type || 'image/jpeg' }, body: file });
    } catch {
      throw new LiveError('NETWORK', 'Mangawy servers are not reachable. Check your connection.', 0);
    }
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new LiveError(json?.error?.code ?? 'ERROR', json?.error?.message ?? `Request failed (${res.status})`, res.status);
    return json as { items: ImageMatch[] };
  },
};

// ── Mawy, the AI companion ───────────────────────────────────────────────

export type MawyEmotion = 'neutral' | 'happy' | 'excited' | 'thinking' | 'surprised' | 'wink' | 'sad';

export interface MawyReply {
  text: string;
  emotion: MawyEmotion;
  titles: AnimeCard[];
  suggestions: string[];
  engine: 'claude' | 'catalogue';
}

export const mawyApi = {
  reply: (body: { message: string; locale: string; spoilers: boolean; history: { role: 'user' | 'mawy'; text: string }[] }, signal?: AbortSignal) =>
      live.request<MawyReply>('POST', '/ai/companion/reply', body, { signal }),
};