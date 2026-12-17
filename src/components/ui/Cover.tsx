import type { CSSProperties } from 'react';

/**
 * Cover art: the real picture when there is one, otherwise a generated
 * cover from the title's accent colour (like the mobile app's CoverArt).
 */
export function Cover({ title, accent, image, figure, className = '', style, focus = 0, mark = 'center' }: {
  title: string;
  accent: string;
  image?: string;
  figure?: string;
  className?: string;
  style?: CSSProperties;
  /** -1..1 horizontal focus for wide pictures. */
  focus?: number;
  /** Where generated initials go: centred, or in the top corner (under a title). */
  mark?: 'center' | 'corner';
}) {
  // Callers may position the cover themselves (e.g. `absolute inset-0`).
  const position = /\b(absolute|fixed)\b/.test(className) ? '' : 'relative';
  if (image) {
    return (
      <div className={`${position} overflow-hidden bg-deep ${className}`} style={style}>
        <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: `${50 + focus * 50}% 50%` }} />
      </div>
    );
  }
  const initials = title
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return (
    <div
      className={`${position} overflow-hidden ${className}`}
      style={{ background: `radial-gradient(120% 80% at 20% 0%, ${accent}ee, ${accent}55 55%, #0A0D18 100%)`, ...style }}
    >
      <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(135deg, rgba(255,255,255,.12) 0 2px, transparent 2px 14px)' }} />
      {figure ? (
        <img src={figure} alt="" loading="lazy" className="absolute inset-x-0 bottom-0 mx-auto h-[88%] object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,.5)]" />
      ) : (
        <span dir="ltr" className={`absolute font-display text-[2.6em] font-black text-white/90 drop-shadow-[0_4px_18px_rgba(0,0,0,.45)] ${mark === 'corner' ? 'end-[6%] top-[8%] opacity-60' : 'inset-0 grid place-items-center'}`}>
          {initials}
        </span>
      )}
    </div>
  );
}
