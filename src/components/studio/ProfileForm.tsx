import { useEffect, useState, type FormEvent } from 'react';
import { AtSign, CheckCircle2, XCircle } from 'lucide-react';
import { ACCENTS, LINK_KEYS, studioApi, type Accent, type ProfileInput, type StudioProfile } from '@/api/creators';
import { useCreatorsText } from '@/i18n/creators';
import { CreatorAvatar, CreatorName, useCreatorError } from '@/components/creators/parts';
import { Field, TextArea, TextInput } from '@/components/ui/Field';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { PicturePicker } from './common';

/** The creator's page, with a preview that follows every key. */
export function ProfileForm({ profile, name = '', submit, onSaved }: { profile: StudioProfile | null; name?: string; submit: string; onSaved: (p: StudioProfile) => void }) {
  const t = useCreatorsText();
  const f = t.studio.fields;
  const errorOf = useCreatorError();
  const [v, setV] = useState<ProfileInput>(() => ({
    handle: profile?.handle ?? '',
    name: profile?.name ?? name,
    tagline: profile?.tagline ?? '',
    bio: profile?.bio ?? '',
    accent: profile?.accent ?? 'orange',
    links: profile?.links ?? {},
    avatar: profile?.avatarUrl ?? null,
    banner: profile?.bannerUrl ?? null,
  }));
  const set = (p: Partial<ProfileInput>) => setV((x) => ({ ...x, ...p }));
  const [free, setFree] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field?: string }>();
  const okHandle = /^[a-z0-9_]{3,24}$/.test(v.handle);

  useEffect(() => {
    setFree(null);
    if (!okHandle || v.handle === profile?.handle) return;
    const ctrl = new AbortController();
    const id = window.setTimeout(() => studioApi.handleFree(v.handle, ctrl.signal).then((r) => setFree(r.free), () => undefined), 350);
    return () => {
      window.clearTimeout(id);
      ctrl.abort();
    };
  }, [v.handle, okHandle, profile?.handle]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const links = Object.fromEntries(Object.entries(v.links).filter(([, x]) => x?.trim())) as ProfileInput['links'];
    const field = v.name.trim().length < 2 ? 'name' : !okHandle ? 'handle' : v.bio.trim().length < 20 ? 'bio' : Object.values(links).some((x) => !/^https:\/\/[^\s.]+\.\S+$/.test(x)) ? 'links' : null;
    if (field) return setError({ text: t.form.errors[field]!, field });
    setBusy(true);
    setError(undefined);
    try {
      onSaved(await studioApi.saveProfile({ ...v, links }));
    } catch (err) {
      const problem = errorOf(err);
      setError((err as { code?: string }).code === 'CONFLICT' && problem.field === 'handle' ? { ...problem, text: f.taken } : problem);
    } finally {
      setBusy(false);
    }
  };
  const bad = (field: string) => (error?.field === field ? error.text : undefined);
  const color = ACCENTS[v.accent];

  return (
    <form onSubmit={(e) => void save(e)} noValidate className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label={f.name} error={bad('name')}><TextInput value={v.name} maxLength={50} dir="auto" onChange={(e) => set({ name: e.target.value })} invalid={!!bad('name')} required /></Field>
          <Field label={f.handle} error={bad('handle')} hint={f.handleHint}>
            <span className="relative block" dir="ltr">
              <AtSign className="absolute z-10 start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim" />
              <TextInput value={v.handle} maxLength={24} autoCapitalize="none" spellCheck={false} onChange={(e) => set({ handle: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })} invalid={!!bad('handle')} className="pe-24 ps-10" required />
              {free !== null && <span className={`absolute end-3 top-1/2 flex -translate-y-1/2 items-center gap-1 text-xs font-bold ${free ? 'text-mint' : 'text-magenta'}`}>{free ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />} {free ? f.free : f.taken}</span>}
            </span>
          </Field>
        </div>
        <Field label={f.tagline}><TextInput value={v.tagline} maxLength={90} dir="auto" onChange={(e) => set({ tagline: e.target.value })} /></Field>
        <Field label={f.bio} hint={f.bioHint} error={bad('bio')}><TextArea value={v.bio} maxLength={800} dir="auto" onChange={(e) => set({ bio: e.target.value })} invalid={!!bad('bio')} required /></Field>
        <fieldset>
          <legend className="label">{f.accent}</legend>
          <div className="flex flex-wrap gap-3">
            {(Object.keys(ACCENTS) as Accent[]).map((a) => (
              <button key={a} type="button" aria-pressed={v.accent === a} aria-label={t.studio.accents[a]} title={t.studio.accents[a]} onClick={() => set({ accent: a })} className={`h-11 w-11 rounded-2xl border-2 transition ${v.accent === a ? 'scale-110 border-white' : 'border-transparent opacity-70 hover:opacity-100'}`} style={{ background: ACCENTS[a], boxShadow: v.accent === a ? `0 0 26px ${ACCENTS[a]}` : undefined }} />
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-6">
          <PicturePicker label={f.avatar} url={v.avatar} onChange={(avatar) => set({ avatar })} shape="h-32 w-32 rounded-full" />
          <PicturePicker label={f.banner} url={v.banner} onChange={(banner) => set({ banner })} shape="h-32 w-72 max-w-full rounded-2xl" />
        </div>
        <fieldset>
          <legend className="label">{f.links}</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {LINK_KEYS.map((k) => <TextInput key={k} type="url" dir="ltr" maxLength={200} aria-label={t.links[k]} placeholder={`${t.links[k]}: https://…`} value={v.links[k] ?? ''} onChange={(e) => set({ links: { ...v.links, [k]: e.target.value.trim() } })} />)}
          </div>
          {bad('links') && <p className="mt-1.5 text-sm font-semibold text-magenta">{bad('links')}</p>}
        </fieldset>
        {error && <Alert>{error.text}</Alert>}
        <button type="submit" disabled={busy || free === false} className="btn-primary px-8 py-4">{busy ? <Spinner className="text-void" /> : submit}</button>
      </div>

      <aside className="order-first lg:order-none">
        <div className="lg:sticky lg:top-24">
          <p className="hud-label mb-2">{t.studio.preview}</p>
          <div className="panel overflow-hidden transition-shadow duration-500" style={{ boxShadow: `0 40px 90px -50px ${color}`, borderColor: `${color}66` }}>
            <div className="h-28" style={{ background: `radial-gradient(90% 140% at 20% 0%, ${color}aa, transparent 65%), radial-gradient(70% 120% at 100% 100%, ${color}55, transparent 60%)` }}>{v.banner && <img src={v.banner} alt="" className="h-full w-full object-cover opacity-80" />}</div>
            <div className="-mt-10 p-5 pt-0">
              <CreatorAvatar creator={{ name: v.name || '?', avatarUrl: v.avatar, accent: v.accent }} size={80} />
              <div className="mt-2"><CreatorName creator={{ name: v.name || f.name, verified: !!profile?.verified }} className="max-w-full font-display text-xl font-black" /></div>
              <p dir="ltr" className="font-hud text-xs rtl:text-end" style={{ color }}>@{v.handle || '…'}</p>
              {v.tagline && <p className="mt-1 break-words text-sm font-semibold"><bdi>{v.tagline}</bdi></p>}
              <p dir="auto" className="mt-2 line-clamp-5 whitespace-pre-line break-words text-start text-sm text-ink-muted">{v.bio}</p>
            </div>
          </div>
        </div>
      </aside>
    </form>
  );
}
