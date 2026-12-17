// Mangawy video player: shaka-player (HLS, DASH, MP4) with custom controls —
// quality (auto/manual), audio language, subtitles, speed, source switching,
// picture-in-picture, fullscreen, intro/outro skip, episode navigation,
// resume and progress sync. Plays only the signed URLs the backend issues.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import shaka from 'shaka-player';
import {
  Captions,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  SkipBack,
  SkipForward,
  TriangleAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PlaybackInfo } from '@/api/live';
import { clock, useStreamText } from '@/i18n/stream';

export interface VideoPlayerProps {
  playback: PlaybackInfo;
  /** Where to start (seconds). */
  startAt: number;
  onProgress: (position: number, duration: number, final?: boolean) => void;
  onEnded: () => void;
  /** The media server said the playback session is over (HTTP 410). */
  onSessionExpired: (position: number) => void;
  /** Unrecoverable playback error on this source. */
  onFallback: (reason: string, position: number) => void;
  onSwitchSource: (assetId: string, position: number) => void;
  onNavigate: (episodeId: string) => void;
  /** Rendered over the video (e.g. next-episode countdown). */
  overlay?: ReactNode;
}

interface Track {
  id: number;
  height: number | null;
  language: string;
  active: boolean;
  bandwidth: number;
}

interface TextTrack {
  id: number;
  language: string;
  label: string | null;
  active: boolean;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
let polyfilled = false;

export function VideoPlayer(props: VideoPlayerProps) {
  const { playback, startAt } = props;
  const s = useStreamText();
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<shaka.Player | null>(null);
  // Teardown of the previous player (async); the next one waits for it, or it
  // would detach the shared <video> from the new player mid-load.
  const teardown = useRef<Promise<unknown>>(Promise.resolve());
  const cb = useRef(props);
  cb.current = props;

  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(startAt);
  const [duration, setDuration] = useState(playback.episode.durationSeconds ?? 0);
  const [buffered, setBuffered] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [rate, setRate] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [variants, setVariants] = useState<Track[]>([]);
  const [texts, setTexts] = useState<TextTrack[]>([]);
  const [textOn, setTextOn] = useState(false);
  const [autoQuality, setAutoQuality] = useState(true);
  const [menu, setMenu] = useState(false);
  const [controls, setControls] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const hideTimer = useRef<number | undefined>(undefined);

  const refreshTracks = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    setVariants(p.getVariantTracks().map((t) => ({ id: t.id, height: t.height ?? null, language: t.language, active: t.active, bandwidth: t.bandwidth })));
    setTexts(p.getTextTracks().map((t) => ({ id: t.id, language: t.language, label: t.label ?? null, active: t.active })));
    setTextOn(p.isTextTrackVisible());
  }, []);

  // Load (or reload) whenever the playback URL changes.
  useEffect(() => {
    const video = videoRef.current!;
    if (!polyfilled) {
      shaka.polyfill.installAll();
      polyfilled = true;
    }
    let disposed = false;
    let expired = false;
    setError(null);
    setLoading(true);
    const player = new shaka.Player();
    playerRef.current = player;

    const fail = (err: shaka.util.Error | Error) => {
      if (disposed) return;
      const se = err as shaka.util.Error;
      // 1001 = BAD_HTTP_STATUS, data[1] = status. 410 = session/URL expired.
      if (se.code === 1001 && Array.isArray(se.data) && se.data[1] === 410) {
        if (!expired) {
          expired = true;
          cb.current.onSessionExpired(video.currentTime || startAt);
        }
        return;
      }
      if (se.code === 7000) return; // LOAD_INTERRUPTED: a newer load replaced this one
      if (se.severity !== undefined && se.severity !== 2) return; // recoverable: shaka retries itself
      setLoading(false);
      setError(`${s.player.error}${se.code ? ` (#${se.code})` : ''}`);
    };

    player.addEventListener('error', (e) => fail((e as unknown as { detail: shaka.util.Error }).detail));
    // shaka treats HTTP 410 as recoverable and retries quietly; a 410 from our
    // media server means the session is over, so catch it on the first retry.
    player.getNetworkingEngine()?.addEventListener('retry', (e) => {
      const err = (e as unknown as { error?: shaka.util.Error }).error;
      if (err?.code === 1001 && Array.isArray(err.data) && err.data[1] === 410) fail(err);
    });
    player.addEventListener('buffering', (e) => setLoading((e as unknown as { buffering: boolean }).buffering));
    for (const ev of ['trackschanged', 'variantchanged', 'adaptation', 'textchanged', 'texttrackvisibility']) player.addEventListener(ev, refreshTracks);

    (async () => {
      await teardown.current.catch(() => undefined);
      if (disposed) return;
      await player.attach(video);
      const retry = { maxAttempts: 4, baseDelay: 500, backoffFactor: 2, fuzzFactor: 0.5, timeout: 20_000, stallTimeout: 10_000, connectionTimeout: 10_000 };
      player.configure({
        streaming: { retryParameters: retry, bufferingGoal: 30, rebufferingGoal: 2 },
        manifest: { retryParameters: retry },
        abr: { enabled: true },
        preferredAudioLanguage: playback.source.primaryLanguage,
      });
      await player.load(playback.source.url, startAt > 1 ? startAt : null, playback.source.mimeType);
      if (disposed) return;
      for (const sub of playback.subtitles) {
        try {
          await player.addTextTrackAsync(sub.url, sub.language, 'subtitles', 'text/vtt', undefined, sub.label);
        } catch {
          // A broken subtitle track must not stop the video.
        }
      }
      const preferred = playback.subtitles.find((x) => x.isDefault) ?? playback.subtitles[0];
      const track = preferred ? player.getTextTracks().find((t) => t.language === preferred.language) : undefined;
      if (track) {
        player.selectTextTrack(track);
        await player.setTextTrackVisibility(true);
      }
      refreshTracks();
      setLoading(false);
      try {
        await video.play();
      } catch {
        setPlaying(false); // autoplay blocked: wait for a tap
      }
    })().catch(fail);

    return () => {
      disposed = true;
      playerRef.current = null;
      teardown.current = player.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playback.source.url]);

  // Video element events.
  useEffect(() => {
    const v = videoRef.current!;
    const onTime = () => {
      setTime(v.currentTime);
      const b = v.buffered;
      for (let i = 0; i < b.length; i++) if (b.start(i) <= v.currentTime && b.end(i) >= v.currentTime) setBuffered(b.end(i));
    };
    const onMeta = () => Number.isFinite(v.duration) && setDuration(v.duration);
    const onPlay = () => setPlaying(true);
    const onPause = () => {
      setPlaying(false);
      if (v.currentTime > 0) cb.current.onProgress(v.currentTime, v.duration || duration);
    };
    const onEnded = () => {
      setPlaying(false);
      cb.current.onProgress(v.duration, v.duration);
      cb.current.onEnded();
    };
    const onVolume = () => {
      setMuted(v.muted);
      setVolume(v.volume);
    };
    const onRate = () => setRate(v.playbackRate);
    const onWaiting = () => setLoading(true);
    const onPlaying = () => setLoading(false);
    const map: [string, () => void][] = [
      ['timeupdate', onTime],
      ['durationchange', onMeta],
      ['loadedmetadata', onMeta],
      ['play', onPlay],
      ['pause', onPause],
      ['ended', onEnded],
      ['volumechange', onVolume],
      ['ratechange', onRate],
      ['waiting', onWaiting],
      ['playing', onPlaying],
    ];
    for (const [e, f] of map) v.addEventListener(e, f);
    return () => {
      for (const [e, f] of map) v.removeEventListener(e, f);
    };
  }, [duration]);

  // Progress sync every 10 s of playback, and when the page hides or the player goes away.
  useEffect(() => {
    const v = videoRef.current!;
    const id = window.setInterval(() => {
      if (!v.paused && v.currentTime > 0) cb.current.onProgress(v.currentTime, v.duration || 0);
    }, 10_000);
    const onHide = () => {
      if (document.visibilityState === 'hidden' && v.currentTime > 0) cb.current.onProgress(v.currentTime, v.duration || 0, true);
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onHide);
      if (v.currentTime > 0) cb.current.onProgress(v.currentTime, v.duration || 0, true);
    };
  }, [playback.episode.id]);

  useEffect(() => {
    const onFs = () => setFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const video = () => videoRef.current!;
  const toggle = () => (video().paused ? void video().play().catch(() => undefined) : video().pause());
  const seek = (t: number) => {
    video().currentTime = Math.max(0, Math.min(duration || Infinity, t));
  };
  const nudge = useCallback(() => {
    setControls(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => !videoRef.current?.paused && !menuRef.current && setControls(false), 3000);
  }, []);
  const menuRef = useRef(menu);
  menuRef.current = menu;

  const toggleFullscreen = async () => {
    const el = containerRef.current!;
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (el.requestFullscreen) await el.requestFullscreen().catch(() => undefined);
    else (video() as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
  };
  const togglePip = async () => {
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else await video().requestPictureInPicture().catch(() => undefined);
  };

  // Keyboard shortcuts while the player has focus.
  const onKey = (e: React.KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') toggle();
    else if (k === 'arrowright' || k === 'l') seek(video().currentTime + 10);
    else if (k === 'arrowleft' || k === 'j') seek(video().currentTime - 10);
    else if (k === 'f') void toggleFullscreen();
    else if (k === 'm') video().muted = !video().muted;
    else if (k === 'c' && texts.length) selectText(textOn ? null : (texts.find((t) => t.active) ?? texts[0]!).id);
    else return;
    e.preventDefault();
    nudge();
  };

  // Track selection.
  const activeVariant = variants.find((v) => v.active);
  const audioLanguages = [...new Set(variants.map((v) => v.language))];
  const heights = [...new Set(variants.filter((v) => v.language === activeVariant?.language).map((v) => v.height).filter((h): h is number => !!h))].sort((a, b) => b - a);
  const selectQuality = (h: number | 'auto') => {
    const p = playerRef.current;
    if (!p) return;
    if (h === 'auto') {
      p.configure({ abr: { enabled: true } });
      setAutoQuality(true);
    } else {
      const track = p.getVariantTracks().filter((t) => t.height === h && t.language === activeVariant?.language).sort((a, b) => b.bandwidth - a.bandwidth)[0];
      if (!track) return;
      p.configure({ abr: { enabled: false } });
      p.selectVariantTrack(track, true);
      setAutoQuality(false);
    }
    refreshTracks();
  };
  const selectAudio = (lang: string) => {
    playerRef.current?.selectAudioLanguage(lang);
    refreshTracks();
  };
  const selectText = (id: number | null) => {
    const p = playerRef.current;
    if (!p) return;
    if (id === null) void p.setTextTrackVisibility(false);
    else {
      const t = p.getTextTracks().find((x) => x.id === id);
      if (t) {
        p.selectTextTrack(t);
        void p.setTextTrackVisibility(true);
      }
    }
    window.setTimeout(refreshTracks, 0);
  };

  const { intro, outro } = playback.skip;
  const inIntro = intro && time >= intro.start && time < intro.end - 1;
  const inOutro = outro && time >= outro.start && time < outro.end - 1;
  const { previousEpisodeId, nextEpisodeId } = playback.navigation;
  const pct = duration ? (time / duration) * 100 : 0;
  const bufPct = duration ? (buffered / duration) * 100 : 0;
  const langLabel = (code: string) => playback.source.audioLanguages.find((a) => a.code === code)?.label ?? code;
  const sources = [playback.source, ...playback.alternatives];

  return (
      <div
          ref={containerRef}
          tabIndex={0}
          onKeyDown={onKey}
          onMouseMove={nudge}
          onTouchStart={nudge}
          className={`group relative aspect-video w-full overflow-hidden rounded-2xl bg-black outline-none ring-cyan/40 focus-visible:ring-2 ${fullscreen ? 'rounded-none' : ''} ${controls ? '' : 'cursor-none'}`}
          data-testid="video-player"
      >
        <video ref={videoRef} className="h-full w-full" playsInline crossOrigin="anonymous" onClick={toggle} onDoubleClick={() => void toggleFullscreen()} />

        {loading && !error && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="flex items-center gap-3 rounded-full bg-black/60 px-4 py-2 text-sm font-bold text-white">
                <Loader2 className="h-5 w-5 animate-spin text-orange" /> {s.player.loading}
              </div>
            </div>
        )}

        {error && (
            <div className="absolute inset-0 grid place-items-center bg-black/80 p-6 text-center">
              <div className="max-w-sm">
                <TriangleAlert className="mx-auto h-10 w-10 text-magenta" />
                <p className="mt-3 font-bold text-white" role="alert">{error}</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button type="button" className="btn-ghost" onClick={() => cb.current.onSessionExpired(video().currentTime || time)}>{s.player.retry}</button>
                  {playback.alternatives.length > 0 && (
                      <button type="button" className="btn-primary" onClick={() => cb.current.onFallback(error, video().currentTime || time)}>{s.player.tryOther}</button>
                  )}
                </div>
              </div>
            </div>
        )}

        {(inIntro || inOutro) && !error && (
            <button
                type="button"
                onClick={() => (inOutro && nextEpisodeId ? cb.current.onNavigate(nextEpisodeId) : seek(inIntro ? intro!.end : outro!.end))}
                className="absolute bottom-24 end-5 z-10 rounded-xl border border-white/30 bg-black/70 px-4 py-2.5 text-sm font-extrabold text-white backdrop-blur hover:bg-white hover:text-black"
            >
              {inIntro ? s.player.skipIntro : nextEpisodeId ? s.player.next : s.player.skipOutro}
            </button>
        )}

        {props.overlay}

        {/* Controls (always LTR: time runs left to right). */}
        <div dir="ltr" className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3 pb-2 pt-10 transition-opacity duration-300 sm:px-4 ${controls || !playing ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
          <div className="relative h-5">
            <div className="absolute inset-x-0 top-2 h-1 rounded-full bg-white/20">
              <div className="absolute inset-y-0 left-0 rounded-full bg-white/35" style={{ width: `${bufPct}%` }} />
              <div className="absolute inset-y-0 left-0 rounded-full bg-orange" style={{ width: `${pct}%` }} />
              {intro && duration > 0 && <div className="absolute inset-y-0 bg-cyan/60" style={{ left: `${(intro.start / duration) * 100}%`, width: `${((intro.end - intro.start) / duration) * 100}%` }} />}
            </div>
            <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={Math.min(time, duration || 0)}
                onChange={(e) => seek(Number(e.target.value))}
                aria-label="Seek"
                className="absolute inset-0 w-full cursor-pointer opacity-0"
            />
          </div>
          <div className="mt-1 flex items-center gap-1 text-white sm:gap-2">
            <Btn label={playing ? s.player.pause : s.player.play} onClick={toggle}>{playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}</Btn>
            <Btn label={s.player.back10} onClick={() => seek(time - 10)} className="hidden sm:grid"><RotateCcw className="h-4 w-4" /></Btn>
            <Btn label={s.player.fwd10} onClick={() => seek(time + 10)} className="hidden sm:grid"><RotateCw className="h-4 w-4" /></Btn>
            {previousEpisodeId && <Btn label={s.player.previous} onClick={() => cb.current.onNavigate(previousEpisodeId)}><SkipBack className="h-4 w-4" /></Btn>}
            {nextEpisodeId && <Btn label={s.player.next} onClick={() => cb.current.onNavigate(nextEpisodeId)}><SkipForward className="h-4 w-4" /></Btn>}
            <div className="group/vol hidden items-center sm:flex">
              <Btn label={muted ? s.player.unmute : s.player.mute} onClick={() => (video().muted = !video().muted)}>{muted || volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}</Btn>
              <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => { video().volume = Number(e.target.value); video().muted = Number(e.target.value) === 0; }} aria-label="Volume" className="w-0 accent-orange opacity-0 transition-all focus:w-20 focus:opacity-100 group-hover/vol:w-20 group-hover/vol:opacity-100" />
            </div>
            <span className="ms-1 font-mono text-xs tabular-nums text-white/80">{clock(time)} / {clock(duration)}</span>
            <div className="flex-1" />
            {texts.length > 0 && (
                <Btn label={s.player.subtitles} onClick={() => selectText(textOn ? null : (texts.find((t) => t.active) ?? texts[0]!).id)} className={textOn ? 'text-orange' : ''}>
                  <Captions className="h-5 w-5" />
                </Btn>
            )}
            <Btn label={s.player.settings} onClick={() => setMenu((m) => !m)} className={menu ? 'text-orange' : ''}><Settings className="h-5 w-5" /></Btn>
            {'pictureInPictureEnabled' in document && document.pictureInPictureEnabled && (
                <Btn label={s.player.pip} onClick={() => void togglePip()} className="hidden sm:grid"><PictureInPicture2 className="h-5 w-5" /></Btn>
            )}
            <Btn label={fullscreen ? s.player.exitFullscreen : s.player.fullscreen} onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}</Btn>
          </div>
        </div>

        {menu && (
            <div dir="auto" className="absolute bottom-16 right-3 z-30 max-h-[70%] w-64 overflow-y-auto rounded-xl border border-white/10 bg-black/90 p-3 text-sm text-white shadow-2xl backdrop-blur" data-testid="player-settings">
              <Section title={s.player.quality}>
                <Opt on={autoQuality} onClick={() => selectQuality('auto')}>
                  {s.player.auto}
                  {autoQuality && activeVariant?.height ? ` (${activeVariant.height}p)` : ''}
                </Opt>
                {heights.map((h) => (
                    <Opt key={h} on={!autoQuality && activeVariant?.height === h} onClick={() => selectQuality(h)}>{h}p</Opt>
                ))}
              </Section>
              {audioLanguages.length > 1 && (
                  <Section title={s.player.audio}>
                    {audioLanguages.map((l) => (
                        <Opt key={l} on={activeVariant?.language === l} onClick={() => selectAudio(l)}>{langLabel(l)}</Opt>
                    ))}
                  </Section>
              )}
              <Section title={s.player.subtitles}>
                <Opt on={!textOn} onClick={() => selectText(null)}>{s.player.off}</Opt>
                {texts.map((t) => (
                    <Opt key={t.id} on={textOn && t.active} onClick={() => selectText(t.id)}>{t.label ?? t.language}</Opt>
                ))}
              </Section>
              <Section title={s.player.speed}>
                <div className="flex flex-wrap gap-1">
                  {SPEEDS.map((r) => (
                      <button key={r} type="button" onClick={() => (video().playbackRate = r)} className={`rounded-lg px-2 py-1 text-xs font-bold ${rate === r ? 'bg-orange text-black' : 'bg-white/10'}`}>{r}×</button>
                  ))}
                </div>
              </Section>
              {sources.length > 1 && (
                  <Section title={s.player.source}>
                    {sources.map((src) => (
                        <Opt key={src.assetId} on={src.assetId === playback.source.assetId} onClick={() => src.assetId !== playback.source.assetId && cb.current.onSwitchSource(src.assetId, video().currentTime)}>
                          {src.provider.name} · {src.protocol}
                          {src.qualities[0]?.label ? ` · ${src.qualities[0].label}` : ''}
                        </Opt>
                    ))}
                  </Section>
              )}
            </div>
        )}
      </div>
  );
}

function Btn({ label, onClick, children, className = '' }: { label: string; onClick: () => void; children: ReactNode; className?: string }) {
  return (
      <button type="button" aria-label={label} title={label} onClick={onClick} className={`grid h-10 w-10 place-items-center rounded-lg transition hover:bg-white/15 ${className}`}>
        {children}
      </button>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
      <div className="mb-3 last:mb-0">
        <p className="mb-1 font-hud text-[10px] uppercase tracking-[0.2em] text-cyan">{title}</p>
        <div className="space-y-0.5">{children}</div>
      </div>
  );
}

function Opt({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
      <button type="button" role="menuitemradio" aria-checked={on} onClick={onClick} className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-start ${on ? 'bg-orange/20 font-bold text-orange' : 'hover:bg-white/10'}`}>
        <span>{children}</span>
        {on ? <ChevronRight className="h-3.5 w-3.5 rtl:hidden" /> : null}
        {on ? <ChevronLeft className="hidden h-3.5 w-3.5 rtl:block" /> : null}
      </button>
  );
}