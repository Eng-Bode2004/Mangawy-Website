import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { studioApi } from '@/api/creators';
import { useI18n } from '@/i18n/I18nProvider';
import { useCreatorsText } from '@/i18n/creators';
import { PictureError, preparePicture } from '@/lib/images';
import { useCreatorError } from '@/components/creators/parts';
import { Spinner } from '@/components/ui/Feedback';

/** Picks a picture and sends it at once; the form keeps its address. */
export function PicturePicker({ label, url, onChange, shape, required }: { label: string; url: string | null; onChange: (url: string | null) => void; shape: string; required?: boolean }) {
  const t = useCreatorsText();
  const f = t.studio.fields;
  const errorOf = useCreatorError();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(undefined);
    try {
      onChange(await studioApi.image(await preparePicture(file)));
    } catch (e) {
      setError(e instanceof PictureError ? t.picture[e.reason] : errorOf(e).text);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <span className="label">{label}{required && ' *'}</span>
      <div className="relative w-fit max-w-full">
        <label className={`group relative grid cursor-pointer place-items-center overflow-hidden border border-dashed border-white/20 bg-void/40 text-center transition focus-within:border-cyan hover:border-cyan/70 ${shape}`}>
          {url && <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />}
          <span className={`relative flex flex-col items-center gap-1.5 p-2 text-xs font-bold ${url ? 'rounded-xl bg-void/70 px-3 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100' : 'text-ink-muted'}`}>
            {busy ? <Spinner /> : <ImagePlus className="h-5 w-5" />} {url ? f.change : f.upload}
          </span>
          {busy && url && <span className="absolute inset-0 grid place-items-center bg-void/60"><Spinner /></span>}
          <input type="file" accept="image/*" className="sr-only" disabled={busy} aria-label={label} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {url && !busy && <button type="button" onClick={() => onChange(null)} className="absolute end-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-void/80 hover:text-magenta" aria-label={`${f.clear}: ${label}`}><X className="h-4 w-4" /></button>}
      </div>
      {error && <p className="mt-1.5 text-sm font-semibold text-magenta" role="alert">{error}</p>}
    </div>
  );
}

/** A window over the page; Esc or a click beside it closes it. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useI18n();
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onMouseDown={(e) => e.target === ref.current && ref.current?.close()} className="m-auto w-[min(40rem,calc(100vw-1.5rem))] max-w-none overflow-visible bg-transparent p-0 text-ink backdrop:bg-black/70 backdrop:backdrop-blur-sm">
      <div className="glass-edge slim-scroll max-h-[88vh] overflow-y-auto !bg-deep p-5 sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-3">
          <h2 className="font-display text-xl font-black">{title}</h2>
          <button type="button" onClick={() => ref.current?.close()} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-edge hover:text-magenta" aria-label={t.common.close}><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** "1.4 GB" */
export function useBytes() {
  const { num, lang } = useI18n();
  const units = lang === 'ar' ? ['ك.ب', 'م.ب', 'ج.ب'] : ['KB', 'MB', 'GB'];
  return (n: number) => {
    const i = n >= 1024 ** 3 ? 2 : n >= 1024 ** 2 ? 1 : 0;
    return `${num(n / 1024 ** (i + 1), { maximumFractionDigits: i === 2 ? 1 : 0 })} ${units[i]}`;
  };
}

/** 90 → "1:30" */
export const toTime = (s: number | null) => (s === null ? '' : `${s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
/** "1:30" → 90; empty → null; anything else → undefined. */
export function fromTime(v: string): number | null | undefined {
  if (!v.trim()) return null;
  const parts = v.trim().split(':');
  if (parts.length > 3 || parts.some((p) => !/^\d{1,3}$/.test(p)) || parts.slice(1).some((p) => Number(p) > 59)) return undefined;
  return parts.reduce((n, p) => n * 60 + Number(p), 0);
}
