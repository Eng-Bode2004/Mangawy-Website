import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, ShieldCheck, X } from 'lucide-react';
import { SHOP_CATEGORIES, type ShopInput } from '@/api';
import { useI18n } from '@/i18n/I18nProvider';
import { useShopError } from '@/components/shop/common';
import { shrinkImage } from '@/lib/images';
import { Field, TextArea, TextInput } from '@/components/ui/Field';
import { Alert, Spinner } from '@/components/ui/Feedback';

export const emptyShop = (): ShopInput => ({
  name: '',
  tagline: '',
  description: '',
  categories: [],
  city: '',
  address: '',
  phone: '',
  registration: '',
  instagram: '',
});

function ImagePick({ label, value, onChange, wide }: { label: string; value?: string; onChange: (v?: string) => void; wide?: boolean }) {
  const { t } = useI18n();
  const [error, setError] = useState(false);
  return (
    <div>
      <span className="label">{label}</span>
      <div className={`relative overflow-hidden rounded-2xl border border-dashed border-edge bg-deep/60 ${wide ? 'aspect-[3/1]' : 'aspect-square w-32'}`}>
        {value ? (
          <>
            <img src={value} alt="" className={`h-full w-full ${wide ? 'object-cover' : 'object-contain p-2'}`} />
            <button type="button" onClick={() => onChange(undefined)} className="absolute end-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-void/80" aria-label={t.common.remove}><X className="h-4 w-4" /></button>
          </>
        ) : (
          <label className="flex h-full cursor-pointer flex-col items-center justify-center gap-1 text-sm text-ink-dim hover:text-ink">
            <ImagePlus className="h-6 w-6" />
            {t.merchant.upload}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  setError(false);
                  onChange(await shrinkImage(f, wide ? 1200 : 400));
                } catch {
                  setError(true);
                }
              }}
            />
          </label>
        )}
      </div>
      {error && <p className="mt-1 text-sm text-magenta">{t.profile.photoError}</p>}
    </div>
  );
}

/**
 * Shop details in three steps (identity, contact, verification). Used to
 * open a shop, to fix a rejected one, and to edit a verified one.
 */
export function ShopForm({ initial, submitLabel, onSubmit, editing = false }: { initial: ShopInput; submitLabel: string; onSubmit: (v: ShopInput) => Promise<void>; editing?: boolean }) {
  const { t, dir } = useI18n();
  const errorOf = useShopError();
  const [v, setV] = useState<ShopInput>(initial);
  const [step, setStep] = useState(0);
  const [agree, setAgree] = useState(editing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field?: string }>();
  const set = <K extends keyof ShopInput>(k: K, value: ShopInput[K]) => setV((s) => ({ ...s, [k]: value }));
  const Next = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const Prev = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const err = (f: string) => (error?.field === f ? error.text : undefined);
  const fieldStep: Record<string, number> = { name: 0, categories: 0, description: 1, city: 1, phone: 1, registration: 2 };

  // Light checks per step so problems show where they are.
  const checkStep = (s: number) => {
    if (s === 0 && v.name.trim().length < 2) return { text: t.merchant.errors.name, field: 'name' };
    if (s === 0 && !v.categories.length) return { text: t.merchant.errors.categories, field: 'categories' };
    if (s === 1 && v.description.trim().length < 20) return { text: t.merchant.errors.description, field: 'description' };
    if (s === 1 && v.city.trim().length < 2) return { text: t.merchant.errors.city, field: 'city' };
    if (s === 1 && !/^\+?[0-9 ()-]{8,18}$/.test(v.phone.trim())) return { text: t.merchant.errors.phone, field: 'phone' };
    if (s === 2 && v.registration.trim().length < 4) return { text: t.merchant.errors.registration, field: 'registration' };
    return undefined;
  };

  const next = () => {
    const e = checkStep(step);
    setError(e);
    if (!e) setStep(step + 1);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (step < 2) return next();
    const problem = checkStep(2);
    if (problem) return setError(problem);
    setBusy(true);
    setError(undefined);
    try {
      await onSubmit(v);
    } catch (ex) {
      const problem = errorOf(ex);
      const known = problem.field && fieldStep[problem.field] !== undefined;
      if (known) {
        setError({ text: t.merchant.errors[problem.field as keyof typeof t.merchant.errors], field: problem.field });
        setStep(fieldStep[problem.field!]!);
      } else setError({ text: ['logo', 'banner', 'images'].includes(problem.field ?? '') ? t.profile.photoError : problem.text });
    } finally {
      setBusy(false);
    }
  };

  const steps: ReactNode[] = [
    <div key="0" className="space-y-5">
      <Field label={t.merchant.fields.name} error={err('name')}><TextInput value={v.name} onChange={(e) => set('name', e.target.value)} invalid={!!err('name')} maxLength={60} /></Field>
      <Field label={t.merchant.fields.tagline} hint={t.merchant.hints.tagline}><TextInput value={v.tagline} onChange={(e) => set('tagline', e.target.value)} maxLength={90} /></Field>
      <div>
        <span className="label">{t.merchant.fields.categories}</span>
        <div className="flex flex-wrap gap-2">
          {SHOP_CATEGORIES.map((c) => {
            const on = v.categories.includes(c);
            return <button key={c} type="button" className={`chip ${on ? 'chip-on' : ''}`} onClick={() => set('categories', on ? v.categories.filter((x) => x !== c) : [...v.categories, c])}>{t.categories[c]}</button>;
          })}
        </div>
        {err('categories') && <p className="mt-1.5 text-sm font-semibold text-magenta">{err('categories')}</p>}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[auto_1fr]">
        <ImagePick label={t.merchant.fields.logo} value={v.logo} onChange={(x) => set('logo', x)} />
        <ImagePick label={t.merchant.fields.banner} value={v.banner} onChange={(x) => set('banner', x)} wide />
      </div>
    </div>,
    <div key="1" className="space-y-5">
      <Field label={t.merchant.fields.description} error={err('description')} hint={t.merchant.hints.description}><TextArea value={v.description} onChange={(e) => set('description', e.target.value)} invalid={!!err('description')} maxLength={600} /></Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label={t.merchant.fields.city} error={err('city')}><TextInput value={v.city} onChange={(e) => set('city', e.target.value)} invalid={!!err('city')} /></Field>
        <Field label={t.merchant.fields.phone} error={err('phone')}><TextInput value={v.phone} onChange={(e) => set('phone', e.target.value)} invalid={!!err('phone')} dir="ltr" inputMode="tel" placeholder="+20 1xx xxx xxxx" /></Field>
      </div>
      <Field label={t.merchant.fields.address}><TextInput value={v.address} onChange={(e) => set('address', e.target.value)} /></Field>
      <Field label={t.merchant.fields.instagram}><TextInput value={v.instagram ?? ''} onChange={(e) => set('instagram', e.target.value)} dir="ltr" placeholder="@yourshop" /></Field>
    </div>,
    <div key="2" className="space-y-5">
      <div className="flex gap-3 rounded-2xl border border-cyan/30 bg-cyan/[0.06] p-4 text-sm text-cyan-200">
        <ShieldCheck className="h-5 w-5 shrink-0" />
        <p>{editing ? t.merchant.reviewOnChange : t.merchant.reviewNote}</p>
      </div>
      <Field label={t.merchant.fields.registration} error={err('registration')} hint={t.merchant.hints.registration}><TextInput value={v.registration} onChange={(e) => set('registration', e.target.value)} invalid={!!err('registration')} dir="ltr" /></Field>
      {!editing && (
        <label className="flex items-start gap-3 text-sm text-ink-muted">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-4 w-4 accent-orange" />
          {t.merchant.agree}
        </label>
      )}
    </div>,
  ];

  return (
    <form onSubmit={submit} noValidate>
      <ol className="mb-6 grid grid-cols-3 gap-2">
        {t.merchant.steps.map((s, i) => (
          <li key={s}>
            <button type="button" onClick={() => (i < step ? setStep(i) : undefined)} className="w-full text-start" disabled={i > step}>
              <span className={`block h-1 rounded-full ${i <= step ? 'bg-gradient-to-r from-plasma to-orange' : 'bg-white/10'}`} />
              <span className={`mt-2 block font-hud text-[11px] uppercase tracking-[0.16em] ${i === step ? 'text-ink' : 'text-ink-dim'}`}>{i + 1}. {s}</span>
            </button>
          </li>
        ))}
      </ol>
      {error && !error.field && <div className="mb-4"><Alert>{error.text}</Alert></div>}
      {steps[step]}
      <div className="mt-8 flex justify-between gap-3">
        {step > 0 ? <button type="button" className="btn-ghost" onClick={() => setStep(step - 1)}><Prev className="h-4 w-4" /> {t.common.back}</button> : <span />}
        {step < 2 ? (
          <button key="next" type="button" className="btn-primary" onClick={next}>{t.common.next} <Next className="h-4 w-4" /></button>
        ) : (
          <button key="submit" type="submit" className="btn-primary" disabled={busy || !agree}>{busy ? <Spinner className="text-void" /> : submitLabel}</button>
        )}
      </div>
    </form>
  );
}
