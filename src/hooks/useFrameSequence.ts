import { useEffect, useRef, useState, type RefObject } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Scroll-scrubbed WebP filmstrip painted on a <canvas>, adapted from the
// Dashly ("Thalmet") hero: frames preload sparse-first so any scroll
// position has a nearby decoded frame, decode() keeps the first paint of a
// frame off the main thread, and a ScrollTrigger pins the section while
// its progress picks the frame.

export interface FrameSequenceOptions {
  containerRef: RefObject<HTMLElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  frameCount: number;
  frameUrl: (index: number) => string;
  /** Extra scroll distance, in px, that the pin consumes. */
  scrollDistance: number;
  /** Reduced motion: no pin, no scrub. */
  disabled?: boolean;
  /** Receives the pin trigger so overlay animations can share its range. */
  onCreate?: (trigger: ScrollTrigger) => void;
}

/** Frames kept decoded on each side of the scrub head (memory budget). */
const KEEP_RADIUS = 24;
const PREFETCH_AHEAD = 8;
const PREFETCH_BEHIND = 4;
const CONCURRENCY = 8;
/** Decoded frames needed before the film counts as ready. */
const READY_THRESHOLD = 20;

export function useFrameSequence({ containerRef, canvasRef, frameCount, frameUrl, scrollDistance, disabled = false, onCreate }: FrameSequenceOptions) {
  const total = frameCount;
  const [ready, setReady] = useState(disabled);
  const [loadProgress, setLoadProgress] = useState(disabled ? 1 : 0);
  const [progress, setProgress] = useState(0);

  const cache = useRef(new Map<number, HTMLImageElement>());
  const pending = useRef(new Set<number>());
  const decoded = useRef(0);
  const progressRef = useRef(0);
  const lastPainted = useRef(-1);
  const lastReported = useRef(0);
  const lastLoad = useRef(0);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const size = useRef({ w: 0, h: 0 });
  const paintRef = useRef<(p: number) => void>(() => {});

  const reportLoad = (force = false) => {
    const p = Math.min(1, decoded.current / Math.ceil(total / 4));
    if (force || p - lastLoad.current > 0.02) {
      lastLoad.current = p;
      setLoadProgress(p);
    }
    if (decoded.current >= READY_THRESHOLD) setReady(true);
  };

  const loadFrame = (index: number) => {
    if (index < 0 || index >= total || cache.current.has(index) || pending.current.has(index)) return;
    pending.current.add(index);
    const img = new Image();
    img.decoding = 'async';
    const store = () => {
      pending.current.delete(index);
      cache.current.set(index, img);
      decoded.current += 1;
      reportLoad();
      paintRef.current(progressRef.current);
    };
    img.onload = () => (img.decode ? img.decode().then(store, store) : store());
    img.onerror = () => pending.current.delete(index);
    img.src = frameUrl(index);
  };

  const paint = (p: number) => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    const { w, h } = size.current;
    if (!canvas || !ctx || !w || !h) return;
    const index = Math.round(p * (total - 1));
    const fallback = index - (index % 4);
    const exact = cache.current.get(index);
    const img = exact ?? cache.current.get(fallback);
    if (!img) {
      loadFrame(index);
      loadFrame(fallback);
      return; // keep the last frame on screen, never flash black
    }
    if (!img.naturalWidth) return;
    const drawn = exact ? index : fallback;
    if (drawn === lastPainted.current) return;
    lastPainted.current = drawn;
    canvas.dataset.frame = String(drawn);
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.fillStyle = '#05060A';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    for (let i = index - PREFETCH_BEHIND; i <= index + PREFETCH_AHEAD; i++) loadFrame(i);
    if (cache.current.size > KEEP_RADIUS * 2 + 30) {
      for (const key of cache.current.keys()) {
        if (Math.abs(key - index) > KEEP_RADIUS && key % 4 !== 0) cache.current.delete(key);
      }
    }
  };
  paintRef.current = paint;

  // Canvas sizing (device-pixel aware).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (!rect?.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingQuality = 'high';
      ctxRef.current = ctx;
      size.current = { w: rect.width, h: rect.height };
      lastPainted.current = -1;
      paint(progressRef.current);
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);

  // Preload: every 4th frame first, then the rest.
  useEffect(() => {
    if (disabled) return;
    let cancelled = false;
    const sparse: number[] = [];
    const dense: number[] = [];
    for (let i = 0; i < total; i++) (i % 4 === 0 ? sparse : dense).push(i);
    const order = [...sparse, ...dense];
    void (async () => {
      for (let i = 0; i < order.length && !cancelled; i += CONCURRENCY) {
        order.slice(i, i + CONCURRENCY).forEach(loadFrame);
        await new Promise((r) => setTimeout(r, i < sparse.length ? 30 : 60));
      }
      if (!cancelled) {
        reportLoad(true);
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled, total]);

  // Pin + scrub.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || disabled) return;
    const trigger = ScrollTrigger.create({
      trigger: container,
      start: 'top top',
      end: `+=${scrollDistance}`,
      pin: true,
      pinSpacing: true,
      scrub: 0.6,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        progressRef.current = self.progress;
        paint(self.progress);
        if (Math.abs(self.progress - lastReported.current) > 0.004 || self.progress === 0 || self.progress === 1) {
          lastReported.current = self.progress;
          setProgress(self.progress);
        }
      },
    });
    loadFrame(0);
    paint(0);
    onCreate?.(trigger);
    return () => trigger.kill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled, scrollDistance, total, onCreate]);

  return { ready, loadProgress, progress };
}
