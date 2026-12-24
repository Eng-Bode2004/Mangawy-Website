// The open book: its pages bend as they turn, follow the finger, and can be zoomed.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import type { ChapterPage } from '@/api/manga';
import { openingOf, openings, paperShape, type Half } from '@/lib/book';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const PAPER = '#f6f2ea';
/** How far the free edge runs ahead of the spine, in degrees. */
const BEND = 95;
const TURN_MS = 620;
const MAX_ZOOM = 4;

export interface BookHandle {
  /** 1: the next pages, -1: the ones before. */
  turn: (dir: 1 | -1) => void;
  zoomBy: (factor: number) => void;
}

interface Turn {
  /** The opening nearer the start of the book, and the one nearer the end. */
  from: number;
  to: number;
  dir: 1 | -1;
}
type Side = 'left' | 'right';

/** One side of the open book. */
function Paper({ pages, half, side, w, h }: { pages: ChapterPage[]; half: NonNullable<Half>; side: Side; w: number; h: number }) {
  const wide = half.part !== 'whole';
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: PAPER }}>
      <img src={pages[half.page]!.url} alt="" draggable={false} decoding="sync" className="absolute top-0 max-w-none select-none object-contain" style={{ width: wide ? w * 2 : w, height: h, left: half.part === 'right' ? -w : 0 }} />
      {/* The fold beside the spine. */}
      <div className="absolute inset-0" style={{ background: `linear-gradient(to ${side}, rgba(0,0,0,.34), rgba(0,0,0,.1) 4%, transparent 13%, transparent 94%, rgba(0,0,0,.05))` }} />
    </div>
  );
}

/** A page as it looks lying flat, drawn once, so the bent page can be cut from it column by column. */
function flat(pages: ChapterPage[], half: Half, w: number, h: number, dpr: number, ghost: boolean, ready: () => void) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * dpr));
  c.height = Math.max(1, Math.round(h * dpr));
  const g = c.getContext('2d')!;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, c.width, c.height);
  const p = half && pages[half.page];
  if (!p) return c;
  const img = new Image();
  img.src = p.url;
  const draw = () => {
    // As object-contain does; a wide drawing is fitted to both sides at once.
    const room = half.part === 'whole' ? c.width : c.width * 2;
    const k = Math.min(room / img.naturalWidth, c.height / img.naturalHeight);
    const [iw, ih] = [img.naturalWidth * k, img.naturalHeight * k];
    g.save();
    g.imageSmoothingQuality = 'high';
    if (ghost) {
      g.globalAlpha = 0.12;
      g.translate(c.width, 0);
      g.scale(-1, 1);
    }
    g.drawImage(img, (room - iw) / 2 - (half.part === 'right' ? c.width : 0), (c.height - ih) / 2, iw, ih);
    g.restore();
  };
  if (img.complete && img.naturalWidth) draw();
  else
    img.onload = () => {
      draw();
      ready();
    };
  return c;
}

/** The dark of the fold: `s` runs from the spine (0) to the free edge (1). The same as in Paper. */
const fold = (s: number) => (s < 0.04 ? 0.34 - (0.24 * s) / 0.04 : s < 0.13 ? 0.1 * (1 - (s - 0.04) / 0.09) : s > 0.94 ? (0.05 * (s - 0.94)) / 0.06 : 0);

/** The page being turned, bent like paper and seen from above the middle of the book. */
function Leaf({ pages, front, back, lead, w, h, box, at }: { pages: ChapterPage[]; front: Half; back: Half | 'paper'; lead: Side; w: number; h: number; box: { w: number; h: number }; at: RefObject<((p: number, shift: number) => void) | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = canvas.current!;
    const g = c.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(box.w * dpr);
    c.height = Math.round(box.h * dpr);
    let last: [number, number] | null = null;
    const again = () => last && draw(...last);
    const sides = [flat(pages, front, w, h, dpr, false, again), flat(pages, back === 'paper' ? front : back, w, h, dpr, back === 'paper', again)] as const;
    const sign = lead === 'right' ? 1 : -1;
    const count = Math.min(260, Math.max(60, Math.round(w / 2)));
    const eye = Math.max(1500, w * 3.4);

    const draw = (p: number, shift: number) => {
      last = [p, shift];
      const bend = Math.sin(Math.PI * p) * BEND;
      const first = 180 * p - bend / 2;
      const columns: { x0: number; x1: number; k0: number; k1: number; z: number; s: number; slope: number }[] = [];
      let [x, z] = [0, 0];
      for (let i = 0; i < count; i++) {
        const angle = ((first + (bend * (i + 0.5)) / count) * Math.PI) / 180;
        const k0 = eye / (eye - z);
        const x0 = x * k0;
        x += (Math.cos(angle) * w) / count;
        z += (Math.sin(angle) * w) / count;
        const k1 = eye / (eye - z);
        columns.push({ x0, x1: x * k1, k0, k1, z, s: (i + 0.5) / count, slope: Math.sin(angle) });
      }
      const edge = columns.at(-1)!;
      // What is nearer the eye covers the rest.
      columns.sort((a, b) => a.z - b.z);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      const spine = (box.w / 2 + shift) * dpr;
      const middle = c.height / 2;
      const slice = w / count;
      for (const m of columns) {
        const isFront = m.x1 >= m.x0;
        // Whole pixels, so that neighbours meet without a gap or an overlap.
        const x0 = Math.round(spine + sign * m.x0 * dpr);
        const x1 = Math.round(spine + sign * m.x1 * dpr);
        if (x0 === x1) continue;
        const [left, width] = [Math.min(x0, x1), Math.abs(x1 - x0)];
        const height = (h * dpr * (m.k0 + m.k1)) / 2;
        const picture = isFront ? sides[0] : sides[1];
        // The front is cut from the spine outwards; the back from its own spine, on the other side.
        const out = m.s * w - slice / 2;
        const sx = (isFront === (lead === 'right') ? out : w - out - slice) * dpr;
        g.drawImage(picture, Math.max(0, sx), 0, Math.min(slice * dpr, picture.width - Math.max(0, sx)), picture.height, left, middle - height / 2, width, height);
        const dark = m.slope * (isFront ? 0.42 : 0.26) + fold(m.s);
        if (dark > 0.004) {
          g.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`;
          g.fillRect(left, middle - height / 2, width, height);
        }
      }
      // The thin edge of the paper.
      g.fillStyle = 'rgba(70,60,45,.45)';
      g.fillRect(Math.round(spine + sign * edge.x1 * dpr) - 1, middle - (h * dpr * edge.k1) / 2, Math.ceil(dpr), h * dpr * edge.k1);
    };
    at.current = draw;
    return () => {
      at.current = null;
    };
  }, [at, back, box.h, box.w, front, h, lead, pages, w]);
  return <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full" />;
}

export const Book = forwardRef<BookHandle, {
  pages: ChapterPage[];
  rtl: boolean;
  /** Two pages side by side. */
  two: boolean;
  /** The page on view, as a position in the chapter. */
  page: number;
  onPage: (page: number) => void;
  /** Turning past the last page. */
  onEnd: () => void;
  /** A tap in the middle. */
  onTap: () => void;
  onZoom?: (zoom: number) => void;
}>(function Book({ pages, rtl, two, page, onPage, onEnd, onTap, onZoom }, ref) {
  const still = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const zoomed = useRef<HTMLDivElement>(null);
  const castLead = useRef<HTMLDivElement>(null);
  const castTrail = useRef<HTMLDivElement>(null);
  const leafAt = useRef<((p: number, shift: number) => void) | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  const spreads = useMemo(() => openings(pages, two, rtl), [pages, two, rtl]);
  const shape = useMemo(() => paperShape(pages, two), [pages, two]);
  const lead: Side = rtl ? 'left' : 'right';
  const trail: Side = rtl ? 'right' : 'left';
  const w = Math.max(1, Math.floor(Math.min(box.w / (two ? 2 : 1), box.h / shape)));
  const h = Math.floor(w * shape);

  useLayoutEffect(() => {
    const el = stage.current!;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // ── Turning ────────────────────────────────────────────────────────────
  const [view, setView] = useState<{ index: number; turn: Turn | null }>(() => ({ index: openingOf(spreads, page), turn: null }));
  const now = useRef(view);
  const progress = useRef(0);
  const frame = useRef(0);
  const dragging = useRef(false);
  const show = useCallback((v: typeof view) => {
    now.current = v;
    setView(v);
  }, []);

  /** Where the book's middle is: a lone page sits in the centre. */
  const shift = useCallback(
    (index: number) => {
      const s = spreads[index];
      if (!s) return 0;
      if (s.left && s.right) return 0;
      return s.left ? w / 2 : -w / 2;
    },
    [spreads, w],
  );

  const paint = useCallback(
    (p: number) => {
      progress.current = p;
      const { index, turn } = now.current;
      const x = turn ? shift(turn.from) * (1 - p) + shift(turn.to) * p : shift(index);
      if (sheet.current) sheet.current.style.transform = `translateX(${x}px)`;
      leafAt.current?.(p, x);
      const dark = turn ? Math.sin(Math.PI * p) : 0;
      if (castLead.current) castLead.current.style.opacity = String(dark * (1 - p) + (turn ? 0.12 * dark : 0));
      if (castTrail.current) castTrail.current.style.opacity = String(dark * p);
    },
    [shift],
  );

  const settle = useCallback(
    (index: number) => {
      cancelAnimationFrame(frame.current);
      dragging.current = false;
      show({ index, turn: null });
      const on = spreads[index]?.pages;
      if (on) onPage(on.at(-1)!);
    },
    [onPage, show, spreads],
  );

  /** Lets the page fall to one side. */
  const run = useCallback(
    (target: 0 | 1) => {
      const { turn } = now.current;
      if (!turn) return;
      cancelAnimationFrame(frame.current);
      const start = progress.current;
      const length = Math.max(160, TURN_MS * Math.abs(target - start));
      const t0 = performance.now();
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / length);
        const eased = start === 0 || start === 1 ? (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2) : 1 - (1 - k) ** 3;
        paint(start + (target - start) * eased);
        if (k < 1) frame.current = requestAnimationFrame(tick);
        else settle(target ? turn.to : turn.from);
      };
      frame.current = requestAnimationFrame(tick);
    },
    [paint, settle],
  );

  /** Lifts a page. False: there is none that way. */
  const lift = useCallback(
    (target: number, held: boolean) => {
      const { turn } = now.current;
      // A quick second turn: the first one lands at once.
      const index = turn ? (turn.dir === 1 ? turn.to : turn.from) : now.current.index;
      if (turn) cancelAnimationFrame(frame.current);
      const goal = turn && target === now.current.index + 1 ? index + 1 : turn && target === now.current.index - 1 ? index - 1 : target;
      if (goal === index || goal < 0 || goal >= spreads.length) {
        if (turn) settle(index);
        return false;
      }
      if (still && !held) {
        settle(goal);
        return true;
      }
      const dir = goal > index ? 1 : -1;
      dragging.current = held;
      progress.current = dir === 1 ? 0 : 1;
      show({ index, turn: { from: Math.min(index, goal), to: Math.max(index, goal), dir } });
      return true;
    },
    [settle, show, spreads.length, still],
  );

  useLayoutEffect(() => {
    paint(view.turn ? progress.current : 0);
    if (view.turn && !dragging.current) run(view.turn.dir === 1 ? 1 : 0);
    // Only when another page is lifted; the size is handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  useLayoutEffect(() => paint(progress.current), [paint]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // Another layout, or a page chosen elsewhere.
  const layout = useRef(spreads);
  useLayoutEffect(() => {
    const goal = openingOf(spreads, page);
    if (layout.current !== spreads) {
      layout.current = spreads;
      cancelAnimationFrame(frame.current);
      dragging.current = false;
      show({ index: goal, turn: null });
      return;
    }
    const { index, turn } = now.current;
    if (!turn && goal !== index) lift(goal, false);
  }, [spreads, page, show, lift]);

  const step = useCallback(
    (dir: 1 | -1) => {
      setZoom(1, 0, 0);
      const { index, turn } = now.current;
      const at = turn ? (turn.dir === 1 ? turn.to : turn.from) : index;
      if (dir === 1 && at >= spreads.length - 1) {
        if (turn) settle(at);
        return onEnd();
      }
      lift(index + dir, false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lift, onEnd, settle, spreads.length],
  );

  // ── Zoom ───────────────────────────────────────────────────────────────
  const zoom = useRef({ k: 1, x: 0, y: 0 });
  const setZoom = useCallback(
    (k: number, x: number, y: number, smooth = false) => {
      const el = stage.current;
      if (!el || !zoomed.current) return;
      const to = Math.min(MAX_ZOOM, Math.max(1, k));
      const roomX = ((to - 1) * el.clientWidth) / 2;
      const roomY = ((to - 1) * el.clientHeight) / 2;
      const next = { k: to, x: Math.min(roomX, Math.max(-roomX, x)), y: Math.min(roomY, Math.max(-roomY, y)) };
      if (next.k !== zoom.current.k) onZoom?.(next.k);
      zoom.current = next;
      zoomed.current.style.transition = smooth ? 'transform .28s cubic-bezier(.2,.8,.2,1)' : 'none';
      zoomed.current.style.transform = next.k === 1 ? '' : `translate(${next.x}px, ${next.y}px) scale(${next.k})`;
    },
    [onZoom],
  );
  /** Zooms around a point of the screen, which stays where it is. */
  const zoomAt = useCallback(
    (k: number, clientX: number, clientY: number, smooth = false) => {
      const r = stage.current!.getBoundingClientRect();
      const px = clientX - r.left - r.width / 2;
      const py = clientY - r.top - r.height / 2;
      const { k: old, x, y } = zoom.current;
      const to = Math.min(MAX_ZOOM, Math.max(1, k));
      setZoom(to, px - ((px - x) / old) * to, py - ((py - y) / old) * to, smooth);
    },
    [setZoom],
  );

  useImperativeHandle(ref, () => ({ turn: step, zoomBy: (f) => setZoom(zoom.current.k * f, zoom.current.x * f, zoom.current.y * f, true) }), [step, setZoom]);

  useEffect(() => {
    const el = stage.current!;
    let last = 0;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) return zoomAt(zoom.current.k * Math.exp(-e.deltaY / 300), e.clientX, e.clientY);
      if (zoom.current.k > 1) return setZoom(zoom.current.k, zoom.current.x - e.deltaX, zoom.current.y - e.deltaY);
      // One notch, or one swipe of a touchpad, is one page.
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : rtl ? -e.deltaX : e.deltaX;
      if (Math.abs(d) < 12 || performance.now() - last < 380) return;
      last = performance.now();
      step(d > 0 ? 1 : -1);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [rtl, setZoom, step, zoomAt]);

  // ── Fingers and mouse ──────────────────────────────────────────────────
  const touch = useRef({
    points: new Map<number, { x: number; y: number }>(),
    kind: 'none' as 'none' | 'press' | 'turn' | 'pan' | 'pinch',
    x: 0, y: 0, at: 0, speed: 0, lastX: 0, lastAt: 0, base: { k: 1, x: 0, y: 0 }, gap: 1, dir: 1 as 1 | -1, tapAt: 0, tapTimer: 0,
  });

  const down = (e: ReactPointerEvent) => {
    if (e.button) return;
    const t = touch.current;
    stage.current!.setPointerCapture(e.pointerId);
    t.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (t.points.size === 2) {
      if (t.kind === 'turn') run(t.dir === 1 ? 0 : 1);
      const [a, b] = [...t.points.values()] as [{ x: number; y: number }, { x: number; y: number }];
      t.kind = 'pinch';
      t.gap = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      t.base = { ...zoom.current };
      return;
    }
    if (t.points.size > 2) return;
    Object.assign(t, { kind: 'press', x: e.clientX, y: e.clientY, at: e.timeStamp, lastX: e.clientX, lastAt: e.timeStamp, speed: 0, base: { ...zoom.current } });
  };

  const move = (e: ReactPointerEvent) => {
    const t = touch.current;
    if (!t.points.has(e.pointerId)) return;
    t.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (t.kind === 'pinch') {
      if (t.points.size < 2) return;
      const [a, b] = [...t.points.values()] as [{ x: number; y: number }, { x: number; y: number }];
      zoomAt((t.base.k * Math.hypot(a.x - b.x, a.y - b.y)) / t.gap, (a.x + b.x) / 2, (a.y + b.y) / 2);
      return;
    }
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (t.kind === 'press' && Math.hypot(dx, dy) > 8) {
      if (zoom.current.k > 1) t.kind = 'pan';
      else if (Math.abs(dx) > Math.abs(dy)) {
        t.dir = dx < 0 === (lead === 'right') ? 1 : -1;
        const { index, turn } = now.current;
        const at = turn ? (turn.dir === 1 ? turn.to : turn.from) : index;
        if (t.dir === 1 && at >= spreads.length - 1) {
          t.kind = 'none';
          onEnd();
        } else t.kind = lift(index + t.dir, true) ? 'turn' : 'none';
      } else t.kind = 'none';
    }
    if (t.kind === 'pan') setZoom(t.base.k, t.base.x + dx, t.base.y + dy);
    if (t.kind === 'turn') {
      const toLead = lead === 'right' ? -dx : dx; // How far the page went from the side it lies on.
      const part = toLead / (two ? w * 1.7 : w * 1.1);
      paint(Math.min(0.995, Math.max(0.005, t.dir === 1 ? part : 1 + part)));
      const passed = e.timeStamp - t.lastAt;
      // After a rest only the new movement counts.
      if (passed > 0) t.speed = (0.6 * (e.clientX - t.lastX)) / passed + (passed > 80 ? 0 : 0.4 * t.speed);
      t.lastX = e.clientX;
      t.lastAt = e.timeStamp;
    }
  };

  const up = (e: ReactPointerEvent) => {
    const t = touch.current;
    if (!t.points.delete(e.pointerId)) return;
    const kind = t.kind;
    if (t.points.size) return;
    t.kind = 'none';
    if (kind === 'turn') {
      const flick = e.timeStamp - t.lastAt > 120 ? 0 : lead === 'right' ? -t.speed : t.speed;
      const p = progress.current;
      dragging.current = false;
      run(Math.abs(flick) > 0.45 ? (flick > 0 ? 1 : 0) : p > (t.dir === 1 ? 0.32 : 0.68) ? 1 : 0);
      return;
    }
    if (kind !== 'press' || e.type === 'pointercancel') return;
    const r = stage.current!.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const middle = x > 0.28 && x < 0.72;
    // Twice in the middle: zoom.
    if (e.timeStamp - t.tapAt < 280 && (middle || zoom.current.k > 1)) {
      window.clearTimeout(t.tapTimer);
      t.tapAt = 0;
      if (zoom.current.k > 1) setZoom(1, 0, 0, true);
      else zoomAt(2.2, e.clientX, e.clientY, true);
      return;
    }
    t.tapAt = e.timeStamp;
    if (zoom.current.k > 1) return;
    if (!middle) return step(x < 0.5 === (lead === 'left') ? 1 : -1);
    t.tapTimer = window.setTimeout(onTap, 290);
  };
  useEffect(() => () => window.clearTimeout(touch.current.tapTimer), []);

  // The pages around this one are fetched ahead.
  const near = view.turn ? view.turn.to : view.index;
  useEffect(() => {
    for (const s of [near + 1, near - 1, near + 2, near + 3]) for (const i of spreads[s]?.pages ?? []) new Image().src = pages[i]!.url;
  }, [near, pages, spreads]);

  const { index, turn } = view;
  const under = turn ? { lead: spreads[turn.to]!, trail: spreads[turn.from]! } : { lead: spreads[index] ?? spreads[0]!, trail: spreads[index] ?? spreads[0]! };
  const at = turn ? turn.from : index;
  const read = spreads.length > 1 ? at / (spreads.length - 1) : 0;
  const thick = two ? Math.min(12, 2 + pages.length / 12) : 0;
  const half = (side: Side, value: Half) => (
    <div key={side} className="absolute top-0" style={{ width: w, height: h, left: side === 'left' ? 0 : w, boxShadow: value ? '0 26px 50px -14px rgba(0,0,0,.65)' : undefined }}>
      {value && (
        <>
          {/* The pages still below on this side. */}
          {!!thick && (
            <div
              aria-hidden="true"
              className="book-edge absolute inset-y-[3px]"
              style={{ [side]: -(thick * (side === lead ? 1 - read : read)), width: thick + 4 }}
            />
          )}
          <Paper pages={pages} half={value} side={side} w={w} h={h} />
        </>
      )}
      <div ref={side === lead ? castLead : castTrail} className="pointer-events-none absolute inset-0 opacity-0" style={{ background: value ? `linear-gradient(to ${side}, rgba(0,0,0,.62), rgba(0,0,0,.18) 55%, transparent)` : undefined }} />
    </div>
  );

  return (
    <div
      ref={stage}
      dir="ltr"
      data-testid="book"
      data-opening={index}
      className="absolute inset-0 cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div ref={zoomed} className="h-full w-full">
        {box.w > 0 && (
          <>
            <div ref={sheet} className="absolute left-1/2 top-1/2" style={{ width: w * 2, height: h, marginLeft: -w, marginTop: -h / 2 }}>
              {half(trail, under.trail[trail])}
              {half(lead, under.lead[lead])}
            </div>
            {turn && <Leaf pages={pages} front={spreads[turn.from]![lead]} back={two ? spreads[turn.to]![trail] : 'paper'} lead={lead} w={w} h={h} box={box} at={leafAt} />}
          </>
        )}
      </div>
    </div>
  );
});
