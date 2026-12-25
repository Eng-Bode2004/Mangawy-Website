// Content creators: their public pages, and the studio where they publish.
import { live, type AnimeCard } from './live';

export const ACCENTS = { orange: '#FF7A1A', cyan: '#00E5FF', violet: '#8B5CF6', pink: '#FF2E88', green: '#3DFF9A', gold: '#FFB347' } as const;
export type Accent = keyof typeof ACCENTS;
export const LINK_KEYS = ['website', 'youtube', 'instagram', 'tiktok', 'x'] as const;
export type LinkKey = (typeof LINK_KEYS)[number];

export interface PublicCreator {
  id: string;
  handle: string;
  name: string;
  tagline: string;
  bio: string;
  accent: Accent;
  links: Partial<Record<LinkKey, string>>;
  avatarUrl: string | null;
  bannerUrl: string | null;
  verified: boolean;
  followers: number;
  joinedAt: string;
}
export interface CreatorListItem extends PublicCreator {
  titles: number;
}
export type CreatorStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export interface StudioProfile extends PublicCreator {
  status: CreatorStatus;
  reason: string | null;
  trusted: boolean;
  submittedAt: string;
}
export interface CreatorCard extends AnimeCard {
  synopsis: string | null;
  bannerUrl: string | null;
  likes: number;
  premiere: { number: number; at: string } | null;
}
export interface Hub {
  trending: CreatorCard[];
  fresh: CreatorCard[];
  premieres: CreatorCard[];
  creators: CreatorListItem[];
  following: string[];
  fromFollowing: CreatorCard[];
}
export interface CreatorPage {
  creator: CreatorListItem;
  items: CreatorCard[];
  stats: { views: number; episodes: number; likes: number };
  following: boolean;
  isMe: boolean;
}
export interface TitleExtras {
  creator: PublicCreator;
  kind: Kind;
  likes: number;
  comments: number;
  liked: boolean;
  following: boolean;
  isMe: boolean;
  premieres: { number: number; title: string | null; seasonNumber: number; at: string }[];
}
export interface Comment {
  id: string;
  text: string;
  pinned: boolean;
  createdAt: string;
  author: { name: string; username: string | null; isCreator: boolean };
  canDelete: boolean;
  canPin: boolean;
}
export interface CommentPage {
  items: Comment[];
  total: number;
  page: number;
  limit: number;
}

// ── Studio ───────────────────────────────────────────────────────────────

export const KINDS = ['series', 'movie', 'short'] as const;
export type Kind = (typeof KINDS)[number];
export const AGES = ['ALL', '13+', '16+'] as const;
export type Age = (typeof AGES)[number];
export const RIGHTS = ['original', 'licensed', 'public_domain'] as const;
export type Rights = (typeof RIGHTS)[number];

export interface ProfileInput {
  handle: string;
  name: string;
  tagline: string;
  bio: string;
  accent: Accent;
  links: Partial<Record<LinkKey, string>>;
  avatar: string | null;
  banner: string | null;
}
export interface TitleInput {
  title: string;
  titleAr: string;
  synopsis: string;
  synopsisAr: string;
  genres: string[];
  tags: string[];
  ageRating: Age;
  finished: boolean;
  cover: string | null;
  banner: string | null;
}
export interface EpisodeInput {
  number?: number;
  seasonNumber?: number;
  title?: string | null;
  titleAr?: string | null;
  synopsis?: string | null;
  /** Left out: keep it. null: back to the frame from the video. */
  thumbnail?: string | null;
  publishAt?: string | null;
  introStart?: number | null;
  introEnd?: number | null;
  outroStart?: number | null;
  outroEnd?: number | null;
}
export type ReviewStatus = 'draft' | 'review' | 'approved' | 'rejected';
export interface StudioEpisode {
  id: string;
  number: number;
  title: string | null;
  titleAr: string | null;
  synopsis: string | null;
  thumbnailUrl: string | null;
  customThumbnail: boolean;
  durationSeconds: number | null;
  introStart: number | null;
  introEnd: number | null;
  outroStart: number | null;
  outroEnd: number | null;
  status: ReviewStatus;
  reason: string | null;
  publishAt: string | null;
  live: boolean;
  video: 'READY' | 'PROCESSING' | 'FAILED' | 'NEEDS_REVIEW' | 'MISSING_VIDEO';
  videoError: string | null;
  upload: { id: string; status: string; fileName: string; percent: number } | null;
  subtitles: string[];
}
interface TitleBase {
  id: string;
  kind: Kind;
  status: ReviewStatus | 'removed';
  reason: string | null;
  paused: boolean;
  live: boolean;
  rights: { kind: Rights; note: string } | null;
  title: string;
  titleAr: string | null;
  synopsis: string;
  synopsisAr: string | null;
  genres: string[];
  tags: string[];
  ageRating: Age;
  finished: boolean;
  coverUrl: string | null;
  bannerUrl: string | null;
  likes: number;
  comments: number;
}
export interface StudioTitle extends TitleBase {
  seasons: { id: string; number: number; episodes: StudioEpisode[] }[];
}
export interface StudioTitleItem extends TitleBase {
  episodeCount: number;
  liveEpisodes: number;
  waitingEpisodes: number;
  views: number;
}
export type LevelKey = 'rookie' | 'rising' | 'star' | 'elite' | 'legend';
export interface Overview {
  days: number;
  now: { watching: number };
  period: { views: number; viewers: number; watchHours: number; newFollowers: number };
  previous: { views: number; watchHours: number };
  allTime: { views: number; watchHours: number; followers: number; likes: number; comments: number; titles: number; liveTitles: number };
  level: { key: LevelKey; number: number; score: number; next: { key: LevelKey; at: number } | null; progress: number };
  series: { date: string; views: number; watchHours: number; followers: number }[];
  retention: { at: number; share: number }[];
  hours: { day: number; hour: number; views: number }[];
  topTitles: { id: string; title: string; views: number; watchHours: number; completion: number }[];
  topEpisodes: { id: string; titleId: string; title: string; number: number; name: string | null; views: number; completion: number }[];
  storage: { usedBytes: number; quotaBytes: number };
}
export interface StudioUpload {
  id: string;
  status: string;
  stage: string | null;
  error: string | null;
  chunkSize: number;
  totalChunks: number;
  receivedChunks: number[];
  bytesReceived: number;
}

const L = (lang: string) => `lang=${encodeURIComponent(lang)}`;
/** Follows and likes need the account, which may still be loading. */
const get = async <T>(path: string, signal?: AbortSignal) => {
  await live.restore();
  return live.request<T>('GET', path, undefined, { signal });
};

export const creatorsApi = {
  hub: (lang: string, signal?: AbortSignal) => get<Hub>(`/creators/hub?${L(lang)}`, signal),
  list: (search: string, signal?: AbortSignal) => get<{ items: CreatorListItem[] }>(`/creators?limit=24${search ? `&search=${encodeURIComponent(search)}` : ''}`, signal),
  page: (handle: string, lang: string, signal?: AbortSignal) => get<CreatorPage>(`/creators/profile/${encodeURIComponent(handle)}?${L(lang)}`, signal),
  extras: (titleId: string) => get<TitleExtras | { creator: null }>(`/creators/titles/${titleId}`),
  follow: (id: string, on: boolean) => live.request<{ following: boolean; followers: number }>(on ? 'PUT' : 'DELETE', `/creators/${id}/follow`),
  like: (titleId: string, on: boolean) => live.request<{ liked: boolean; likes: number }>(on ? 'PUT' : 'DELETE', `/creators/titles/${titleId}/like`),
  comments: (titleId: string, page = 1) => get<CommentPage>(`/creators/titles/${titleId}/comments?page=${page}`),
  comment: (titleId: string, text: string) => live.request<CommentPage>('POST', `/creators/titles/${titleId}/comments`, { text }),
  deleteComment: (id: string) => live.request('DELETE', `/creators/comments/${id}`),
  pinComment: (id: string, pinned: boolean) => live.request('PUT', `/creators/comments/${id}/pin`, { pinned }),
};

export const studioApi = {
  /** Any account can open a studio; its roles change, so the account is loaded again. */
  async join() {
    await live.request('POST', '/studio/join');
    await live.reload();
  },
  profile: () => live.request<{ profile: StudioProfile | null; genres: string[]; limits: { maxFileBytes: number } }>('GET', '/studio/profile'),
  saveProfile: (p: ProfileInput) => live.request<StudioProfile>('PUT', '/studio/profile', p),
  handleFree: (handle: string, signal?: AbortSignal) => live.request<{ free: boolean }>('GET', `/studio/handle?handle=${encodeURIComponent(handle)}`, undefined, { signal }),
  image: async (picture: Blob) => (await live.request<{ url: string }>('POST', '/studio/images', picture)).url,
  overview: (days: number) => live.request<Overview>('GET', `/studio/overview?days=${days}`),
  titles: async () => (await live.request<{ items: StudioTitleItem[] }>('GET', '/studio/titles')).items,
  title: (id: string) => live.request<StudioTitle>('GET', `/studio/titles/${id}`),
  createTitle: (kind: Kind, t: TitleInput) => live.request<StudioTitle>('POST', '/studio/titles', { kind, ...t }),
  saveTitle: (id: string, t: TitleInput) => live.request<StudioTitle>('PUT', `/studio/titles/${id}`, t),
  deleteTitle: (id: string) => live.request('DELETE', `/studio/titles/${id}`),
  submit: (id: string, kind: Rights, note: string) => live.request<{ published: boolean; episodes: number; title: StudioTitle }>('POST', `/studio/titles/${id}/submit`, { rights: { kind, note, confirmed: true } }),
  pause: (id: string, paused: boolean) => live.request<StudioTitle>('PUT', `/studio/titles/${id}/paused`, { paused }),
  addEpisode: (titleId: string, e: EpisodeInput) => live.request<{ episodeId: string; title: StudioTitle }>('POST', `/studio/titles/${titleId}/episodes`, e),
  saveEpisode: (id: string, e: EpisodeInput) => live.request('PUT', `/studio/episodes/${id}`, e),
  deleteEpisode: (id: string) => live.request('DELETE', `/studio/episodes/${id}`),
  deleteVideo: (id: string) => live.request('DELETE', `/studio/episodes/${id}/video`),

  startUpload: (episodeId: string, f: File) => live.request<{ upload: StudioUpload; resumed: boolean }>('POST', `/studio/episodes/${episodeId}/uploads`, { fileName: f.name, sizeBytes: f.size, lastModified: f.lastModified, mimeType: f.type || undefined }),
  chunk: (id: string, index: number, blob: Blob, signal: AbortSignal) => live.request('PUT', `/studio/uploads/${id}/chunks/${index}`, blob, { signal }),
  finishUpload: (id: string) => live.request<StudioUpload>('POST', `/studio/uploads/${id}/complete`),
  retryUpload: (id: string) => live.request<StudioUpload>('POST', `/studio/uploads/${id}/retry`),
  cancelUpload: (id: string) => live.request('DELETE', `/studio/uploads/${id}`),
  subtitle: (id: string, f: File, language: string) => live.request('POST', `/studio/uploads/${id}/subtitles?filename=${encodeURIComponent(f.name)}&language=${language}`, f),
};
