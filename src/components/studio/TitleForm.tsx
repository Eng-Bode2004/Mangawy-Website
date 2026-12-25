import { useState, type FormEvent } from 'react';
import { Clapperboard, Film, Tv, X } from 'lucide-react';
import { AGES, KINDS, studioApi, type Kind, type StudioTitle, type TitleInput } from '@/api/creators';
import { useCreatorsText } from '@/i18n/creators';
import { useCreatorError } from '@/components/creators/parts';
import { Field, TextArea, TextInput } from '@/components/ui/Field';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { PicturePicker } from './common';

const ICONS = { series: Tv, movie: Film, short: Clapperboard };

/** A new title, or the details of one. */
export function TitleForm({ title, genres, onSaved, onCancel }: { title?: StudioTitle; genres: string[]; onSaved: (t: StudioTitle) => void; onCancel?: () => void }) {
  const all = useCreatorsText();
  const t = all.form;
  const errorOf = useCreatorError();
  const [kind, setKind] = useState<Kind>(title?.kind ?? 'series');
  const [v, setV] = useState<TitleInput>(() => ({
    title: title?.title ?? '',
    titleAr: title?.titleAr ?? '',
    synopsis: title?.synopsis ?? '',
    synopsisAr: title?.synopsisAr ?? '',
    genres: title?.genres ?? [],
    tags: title?.tags ?? [],
    ageRating: title?.ageRating ?? 'ALL',
    finished: title?.finished ?? false,
    cover: title?.coverUrl ?? null,
    banner: title?.bannerUrl ?? null,
  }));
  const set = (p: Partial<TitleInput>) => setV((x) => ({ ...x, ...p }));
  const [tag, setTag] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field?: string }>();
  const bad = (f: string) => (error?.field === f ? error.text : undefined);
  const addTag = () => {
    const x = tag.trim();
    if (x.length >= 2 && v.tags.length < 10 && !v.tags.includes(x)) set({ tags: [...v.tags, x] });
    if (x.length >= 2) setTag('');
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const field = !v.title.trim() ? 'title' : v.synopsis.trim().length < 20 ? 'synopsis' : !v.genres.length ? 'genres' : null;
    if (field) return setError({ text: t.errors[field]!, field });
    setBusy(true);
    setError(undefined);
    try {
      onSaved(await (title ? studioApi.saveTitle(title.id, v) : studioApi.createTitle(kind, v)));
    } catch (err) {
      setError(errorOf(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void save(e)} noValidate className="space-y-5">
      {!title && (
        <fieldset>
          <legend className="label">{t.kindTitle}</legend>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {KINDS.map((k) => {
              const Icon = ICONS[k];
              return (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`rounded-2xl border p-3 text-start transition sm:p-4 ${kind === k ? 'border-orange bg-orange/10 shadow-neon' : 'border-edge hover:border-orange/50'}`}>
                  <Icon className={`h-6 w-6 ${kind === k ? 'text-orange' : 'text-ink-muted'}`} />
                  <span className="mt-2 block font-extrabold">{all.kinds[k]}</span>
                  <span className="block text-xs text-ink-muted">{t.kindCopy[k]}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      <div className="flex flex-wrap gap-5">
        <PicturePicker label={t.cover} url={v.cover} onChange={(cover) => set({ cover })} shape="aspect-[2/3] w-32 rounded-2xl" required />
        <PicturePicker label={t.banner} url={v.banner} onChange={(banner) => set({ banner })} shape="h-48 w-80 max-w-full rounded-2xl" />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label={t.title} error={bad('title')}><TextInput value={v.title} maxLength={120} dir="auto" onChange={(e) => set({ title: e.target.value })} invalid={!!bad('title')} required /></Field>
        <Field label={t.titleAr}><TextInput value={v.titleAr} maxLength={120} dir="rtl" onChange={(e) => set({ titleAr: e.target.value })} /></Field>
        <Field label={t.synopsis} hint={t.synopsisHint} error={bad('synopsis')}><TextArea value={v.synopsis} maxLength={3000} dir="auto" onChange={(e) => set({ synopsis: e.target.value })} invalid={!!bad('synopsis')} required /></Field>
        <Field label={t.synopsisAr}><TextArea value={v.synopsisAr} maxLength={3000} dir="rtl" onChange={(e) => set({ synopsisAr: e.target.value })} /></Field>
      </div>
      <fieldset>
        <legend className="label">{t.genres} <span className="normal-case tracking-normal text-ink-dim">({t.genresHint})</span></legend>
        <div className="flex flex-wrap gap-2">
          {genres.map((g) => {
            const on = v.genres.includes(g);
            return <button key={g} type="button" aria-pressed={on} disabled={!on && v.genres.length >= 5} onClick={() => set({ genres: on ? v.genres.filter((x) => x !== g) : [...v.genres, g] })} className={`chip disabled:opacity-40 ${on ? 'chip-on' : ''}`}>{g}</button>;
          })}
        </div>
        {bad('genres') && <p className="mt-1.5 text-sm font-semibold text-magenta">{bad('genres')}</p>}
      </fieldset>
      <Field label={t.tags} hint={t.tagsHint}><TextInput value={tag} maxLength={30} dir="auto" disabled={v.tags.length >= 10} onChange={(e) => setTag(e.target.value)} onBlur={addTag} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } }} /></Field>
      {!!v.tags.length && <div className="!mt-2 flex flex-wrap gap-2">{v.tags.map((x) => <button key={x} type="button" className="chip chip-on" onClick={() => set({ tags: v.tags.filter((y) => y !== x) })} aria-label={`${all.studio.fields.clear}: ${x}`}><bdi>{x}</bdi> <X className="h-3.5 w-3.5" /></button>)}</div>}
      <fieldset>
        <legend className="label">{t.age}</legend>
        <div className="flex flex-wrap gap-2">{AGES.map((a) => <button key={a} type="button" aria-pressed={v.ageRating === a} onClick={() => set({ ageRating: a })} className={`chip ${v.ageRating === a ? 'chip-on' : ''}`}>{t.ages[a]}</button>)}</div>
      </fieldset>
      {(title?.kind ?? kind) === 'series' && <label className="flex w-fit items-center gap-3 font-semibold"><input type="checkbox" checked={v.finished} onChange={(e) => set({ finished: e.target.checked })} className="h-5 w-5 accent-orange" /> {t.finished}</label>}
      {error && <Alert>{error.text}</Alert>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="btn-primary px-7">{busy ? <Spinner className="text-void" /> : title ? t.save : t.create}</button>
        {onCancel && <button type="button" onClick={onCancel} className="btn-ghost">{t.cancel}</button>}
      </div>
    </form>
  );
}
