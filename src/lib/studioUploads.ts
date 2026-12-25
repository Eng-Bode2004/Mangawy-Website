// Sends creators' videos in chunks. It lives outside React, so uploads go on
// while the creator moves around the website. The server remembers which chunks
// arrived: picking the same file again after a crash sends only what is missing.
import { useSyncExternalStore } from 'react';
import { LiveError } from '@/api/live';
import { studioApi, type StudioEpisode } from '@/api/creators';

export const VIDEO_EXT = ['mkv', 'mp4', 'm4v', 'mov', 'webm', 'avi', 'ts', 'm2ts', 'mts', 'wmv', 'flv', 'mpg', 'mpeg', 'ogv'];
export const SUB_EXT = ['srt', 'vtt', 'ass', 'ssa'];
const FILES_AT_ONCE = 2;
const CHUNKS_AT_ONCE = 4;

export interface UploadItem {
  episodeId: string;
  file: File;
  subtitles: File[];
  state: 'waiting' | 'sending' | 'finishing' | 'sent' | 'error';
  sentBytes: number;
  bytesPerSecond: number;
  resumed: boolean;
  error: unknown;
  uploadId: string | null;
}

const ext = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');
export const isVideo = (f: File) => VIDEO_EXT.includes(ext(f.name));
export const isSubtitle = (f: File) => SUB_EXT.includes(ext(f.name));
const stem = (name: string) => name.replace(/\.[^.]+$/, '');

const LANGS: Record<string, string> = { ar: 'ar', ara: 'ar', arabic: 'ar', 'عربي': 'ar', en: 'en', eng: 'en', english: 'en', ja: 'ja', jpn: 'ja', japanese: 'ja', fr: 'fr', fre: 'fr', french: 'fr' };
/** "05.ar.srt", "Show 05 [Arabic].ass": the language in a subtitle's name. Arabic when it says nothing. */
export function subtitleLanguage(name: string) {
  const last = stem(name).toLowerCase().split(/[\s._\-[\]()]+/).filter(Boolean).pop() ?? '';
  return LANGS[last] ?? 'ar';
}
const subtitleBase = (name: string) => {
  const s = stem(name).toLowerCase();
  const m = /^(.*?)[\s._\-[(]+([^\s._\-[\]()]+)[\])]?$/.exec(s);
  return (m && LANGS[m[2]!] ? m[1]! : s).trim();
};

/** The episode number a file name states: "Show S02E05", "حلقة 12", "[Group] Show - 07 [1080p]". */
export function episodeNumberOf(name: string): number | null {
  const s = stem(name)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(/\b(\d{3,4}[pi]|[48]k|[xh]\.?26[45]|\d+\s?fps|\d+bit|(19|20)\d{2})\b/gi, ' ');
  const m = /s\d{1,2}\s*[ ._-]?e(\d{1,4})/i.exec(s) ?? /(?:episode|\bepi?|\be|الحلقة|الحلقه|حلقة|حلقه)[\s._#-]*(\d{1,4})/i.exec(s) ?? /(?:^|[\s._-])(\d{1,4})(?:v\d)?\s*$/.exec(s.trim()) ?? /-\s*(\d{1,4})\b/.exec(s) ?? /^(\d{1,4})\b/.exec(s.trim());
  const n = m ? Number(m[1]) : 0;
  return n > 0 ? n : null;
}

/** Dropped files as episodes: every video with its subtitles and its number, in order. */
export function planEpisodes(files: File[], existing: Pick<StudioEpisode, 'number' | 'video'>[]) {
  const subs = files.filter(isSubtitle);
  const videos = files.filter(isVideo).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const taken = new Set(existing.filter((e) => e.video !== 'MISSING_VIDEO').map((e) => e.number));
  const planned = new Set<number>();
  const has: string[] = [];
  const plan: { number: number; file: File; subtitles: File[] }[] = [];
  const unnumbered: File[] = [];
  const put = (number: number, file: File) => {
    planned.add(number);
    plan.push({ number, file, subtitles: subs.filter((x) => subtitleBase(x.name) === stem(file.name).toLowerCase()) });
  };
  for (const v of videos) {
    const n = episodeNumberOf(v.name);
    if (n === null || planned.has(n)) unnumbered.push(v);
    else if (taken.has(n)) has.push(v.name);
    else put(n, v);
  }
  let next = 1;
  for (const v of unnumbered) {
    while (taken.has(next) || planned.has(next)) next++;
    put(next, v);
  }
  plan.sort((a, b) => a.number - b.number);
  // `has`: episodes that already have a video keep it. `ignored`: not a video or a subtitle.
  return { plan, has, ignored: files.filter((f) => !isVideo(f) && !isSubtitle(f)).map((f) => f.name) };
}

class StudioUploader {
  items: UploadItem[] = [];
  private listeners = new Set<() => void>();
  private stops = new Map<string, AbortController>();

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  snapshot = () => this.items;
  private set(items: UploadItem[]) {
    this.items = items;
    for (const l of this.listeners) l();
  }
  private patch = (id: string, p: Partial<UploadItem>) => this.set(this.items.map((i) => (i.episodeId === id ? { ...i, ...p } : i)));
  private of = (id: string) => this.items.find((i) => i.episodeId === id);

  get busy() {
    return this.items.some((i) => ['waiting', 'sending', 'finishing'].includes(i.state));
  }

  add(episodeId: string, file: File, subtitles: File[] = []) {
    if (['waiting', 'sending', 'finishing'].includes(this.of(episodeId)?.state ?? '')) return;
    this.set([...this.items.filter((i) => i.episodeId !== episodeId), { episodeId, file, subtitles, state: 'waiting', sentBytes: 0, bytesPerSecond: 0, resumed: false, error: null, uploadId: null }]);
    this.pump();
  }
  retry(episodeId: string) {
    this.patch(episodeId, { state: 'waiting', error: null });
    this.pump();
  }
  async cancel(episodeId: string) {
    const item = this.of(episodeId);
    this.stops.get(episodeId)?.abort();
    this.forget(episodeId);
    if (item?.uploadId) await studioApi.cancelUpload(item.uploadId).catch(() => undefined);
  }
  forget(episodeId: string) {
    this.set(this.items.filter((i) => i.episodeId !== episodeId));
  }

  private pump() {
    const running = this.items.filter((i) => i.state === 'sending' || i.state === 'finishing').length;
    for (const i of this.items.filter((x) => x.state === 'waiting').slice(0, Math.max(0, FILES_AT_ONCE - running))) void this.run(i.episodeId);
  }

  private async run(id: string) {
    const { file, subtitles } = this.of(id)!;
    const ctrl = new AbortController();
    this.stops.set(id, ctrl);
    this.patch(id, { state: 'sending' });
    try {
      const { upload: u, resumed } = await studioApi.startUpload(id, file);
      if (ctrl.signal.aborted) return void studioApi.cancelUpload(u.id).catch(() => undefined);
      let sent = u.bytesReceived;
      this.patch(id, { uploadId: u.id, resumed, sentBytes: sent });
      if (u.status === 'UPLOADING') {
        for (const s of subtitles) await studioApi.subtitle(u.id, s, subtitleLanguage(s.name));
        const have = new Set(u.receivedChunks);
        const queue = Array.from({ length: u.totalChunks }, (_, i) => i).filter((i) => !have.has(i));
        const began = performance.now();
        const before = sent;
        const worker = async () => {
          for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
            const blob = file.slice(i * u.chunkSize, (i + 1) * u.chunkSize);
            for (let attempt = 1; ; attempt++) {
              try {
                await studioApi.chunk(u.id, i, blob, ctrl.signal);
                break;
              } catch (e) {
                const passing = e instanceof LiveError && (e.code === 'NETWORK' || e.status >= 500 || e.status === 429);
                if (!passing || attempt >= 7 || ctrl.signal.aborted) throw e;
                await new Promise((r) => window.setTimeout(r, Math.min(30_000, 1000 * 2 ** attempt)));
              }
            }
            sent += blob.size;
            const secs = (performance.now() - began) / 1000;
            this.patch(id, { sentBytes: sent, bytesPerSecond: secs > 0.5 ? (sent - before) / secs : 0 });
          }
        };
        await Promise.all(Array.from({ length: CHUNKS_AT_ONCE }, worker));
        this.patch(id, { state: 'finishing' });
        await studioApi.finishUpload(u.id);
      }
      this.patch(id, { state: 'sent', sentBytes: file.size });
    } catch (e) {
      if (!ctrl.signal.aborted) {
        ctrl.abort(); // the other chunks of this file
        this.patch(id, { state: 'error', error: e });
      }
    } finally {
      if (this.stops.get(id) === ctrl) this.stops.delete(id);
      this.pump();
    }
  }
}

export const studioUploads = new StudioUploader();
export const useStudioUploads = () => useSyncExternalStore(studioUploads.subscribe, studioUploads.snapshot);

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (e) => {
    if (studioUploads.busy) e.preventDefault();
  });
}
