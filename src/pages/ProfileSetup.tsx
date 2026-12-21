import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, EyeOff, Search, UserRound } from 'lucide-react';
import { live } from '@/api/live';
import { useI18n } from '@/i18n/I18nProvider';
import { homeFor, nextPage, useSession, welcomeNext } from '@/lib/session';
import { Logo } from '@/components/ui/Logo';
import { LangToggle } from '@/components/ui/LangToggle';
import { Field, TextInput } from '@/components/ui/Field';
import { Alert, Spinner } from '@/components/ui/Feedback';

// After sign-up (email or Google) an otaku answers the same three questions as
// in the Mangawy app: country + favourite language, birthday, then gender.

const MINIMUM_AGE = 13;

/** Languages people watch / read anime and manga in, in their own script (same list as the app). */
const CONTENT_LANGUAGES: [string, string][] = [
  ['ja', '日本語'],
  ['ar', 'العربية'],
  ['en', 'English'],
  ['es', 'Español'],
  ['fr', 'Français'],
  ['zh', '中文'],
  ['ko', '한국어'],
  ['pt', 'Português'],
  ['de', 'Deutsch'],
  ['it', 'Italiano'],
  ['ru', 'Русский'],
  ['tr', 'Türkçe'],
  ['hi', 'हिन्दी'],
  ['id', 'Bahasa Indonesia'],
];

const REGIONS = (
  'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ ' +
  'DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT ' +
  'JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF ' +
  'NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD ' +
  'TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ');

const flagOf = (code: string) => String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));

function useCountries(lang: string) {
  return useMemo(() => {
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames([lang], { type: 'region' });
    } catch {
      names = null;
    }
    return REGIONS.map((code) => ({ code, name: names?.of(code) ?? code, flag: flagOf(code) })).sort((a, b) => a.name.localeCompare(b.name, lang));
  }, [lang]);
}

/** The visitor's region from the browser (ar-EG → EG), else Egypt. */
function guessCountry() {
  for (const l of navigator.languages ?? [navigator.language]) {
    const region = l.split('-')[1]?.toUpperCase();
    if (region && REGIONS.includes(region)) return region;
  }
  return 'EG';
}

function ageOn(birth: Date, today = new Date()) {
  let age = today.getFullYear() - birth.getFullYear();
  if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--;
  return age;
}

type Gender = 'MALE' | 'FEMALE' | 'UNSPECIFIED';
const ART = ['/art/profile_country.gif', '/art/profile_birth.gif', '/art/profile_gender.gif'];

function Tile({ selected, onClick, children, className = '' }: { selected: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`panel flex items-center gap-3 px-4 py-3 text-start transition ${selected ? 'border-orange/70 bg-orange/10 shadow-neon' : 'hover:border-orange/40'} ${className}`}
    >
      {children}
    </button>
  );
}

export default function ProfileSetup() {
  const { t, dir, lang } = useI18n();
  const s = t.auth.setup;
  const { account } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const countries = useCountries(lang);
  const [ready, setReady] = useState(live.ready === true);
  const [step, setStep] = useState(0);
  const [country, setCountry] = useState(() => live.me?.profile?.countryCode ?? guessCountry());
  const [language, setLanguage] = useState(() => live.me?.profile?.favoriteLanguage ?? lang);
  const [query, setQuery] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const saved = live.me?.profile?.dateOfBirth?.split('-').map(Number);
  const [year, setYear] = useState(saved?.[0] ?? 0);
  const [month, setMonth] = useState(saved?.[1] ?? 0);
  const [day, setDay] = useState(saved?.[2] ?? 0);
  const [gender, setGender] = useState<Gender | null>(live.me?.profile?.gender ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const Next = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const Prev = dir === 'rtl' ? ArrowRight : ArrowLeft;

  useEffect(() => welcomeNext.clear(), []);

  useEffect(() => {
    if (ready) return;
    const off = live.subscribe(() => live.ready && setReady(true));
    void live.restore().then(() => setReady(true));
    return () => {
      off();
    };
  }, [ready]);

  const thisYear = new Date().getFullYear();
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(lang, { month: 'long' }).format(new Date(2000, i, 1))), [lang]);
  const daysIn = year && month ? new Date(year, month, 0).getDate() : 31;
  const birth = year && month && day && day <= daysIn ? new Date(year, month - 1, day) : null;
  const age = birth ? ageOn(birth) : null;
  const tooYoung = age !== null && age < MINIMUM_AGE;
  const selected = countries.find((c) => c.code === country);
  const shown = query.trim() ? countries.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()) || c.code === query.trim().toUpperCase()) : countries;

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    );
  }
  if (!live.me) return <Navigate to="/login" replace />;

  const done = () => navigate(nextPage(params) ?? (account ? homeFor(account) : '/app'), { replace: true });

  const finish = async () => {
    if (!birth || !gender) return;
    setBusy(true);
    setError(undefined);
    try {
      const pad = (n: number) => String(n).padStart(2, '0');
      await live.updateProfile({ countryCode: country, favoriteLanguage: language, dateOfBirth: `${year}-${pad(month)}-${pad(day)}`, gender });
      done();
    } catch {
      setError(s.saveFailed);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (step < 2) setStep(step + 1);
    else void finish();
  };

  const canGo = step === 0 ? !!country && !!language : step === 1 ? !!birth && !tooYoung : !!gender;
  const titles = [s.countryTitle, s.birthTitle, s.genderTitle];
  const copies = [s.countryCopy, s.birthCopy, s.genderCopy];

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden lg:block">
        <img src={ART[step]} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-void via-void/30 to-transparent" />
        <div className="absolute inset-0 scanlines opacity-50" />
        <div className="brackets absolute inset-6 rounded-2xl border border-white/10" />
      </div>
      <div className="relative flex flex-col px-5 py-6 sm:px-10">
        <div className="relative flex items-center justify-between">
          <Logo />
          <LangToggle />
        </div>
        <form onSubmit={submit} className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10" noValidate>
          <div className="flex items-center justify-between gap-3">
            <p className="hud-label">{s.kicker}</p>
            <p className="text-sm font-bold text-ink-dim">{s.step(step + 1, 3)}</p>
          </div>
          <div className="mt-3 flex gap-1.5" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-orange' : 'bg-white/10'}`} />
            ))}
          </div>
          <h1 className="mt-5 font-display text-3xl font-black sm:text-4xl">{titles[step]}</h1>
          <p className="mt-2 text-ink-muted">{copies[step]}</p>

          <div className="mt-8 space-y-5">
            {error && <Alert>{error}</Alert>}

            {step === 0 && (
              <>
                <Field label={s.country}>
                  <button type="button" className="field flex w-full items-center gap-3 text-start" onClick={() => setListOpen((o) => !o)} aria-expanded={listOpen}>
                    <span className="text-2xl leading-none">{selected?.flag ?? '🌍'}</span>
                    <span className="flex-1 font-semibold">{selected?.name ?? s.country}</span>
                  </button>
                </Field>
                {listOpen && (
                  <div className="panel p-3">
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim ltr:left-3 rtl:right-3" />
                      <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder={s.searchCountry} className="ltr:pl-9 rtl:pr-9" autoFocus />
                    </div>
                    <ul className="mt-2 max-h-64 overflow-y-auto" role="listbox" aria-label={s.country}>
                      {shown.length === 0 && <li className="px-3 py-4 text-center text-sm text-ink-dim">{s.noResults}</li>}
                      {shown.map((c) => (
                        <li key={c.code}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={c.code === country}
                            onClick={() => {
                              setCountry(c.code);
                              setListOpen(false);
                              setQuery('');
                            }}
                            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start hover:bg-white/5 ${c.code === country ? 'text-orange' : ''}`}
                          >
                            <span className="text-xl leading-none">{c.flag}</span>
                            <span className="flex-1">{c.name}</span>
                            {c.code === country && <Check className="h-4 w-4" />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="mb-2 text-sm font-bold text-ink-muted">{s.language}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {CONTENT_LANGUAGES.map(([code, name]) => (
                      <Tile key={code} selected={language === code} onClick={() => setLanguage(code)} className="py-2.5">
                        <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${language === code ? 'border-orange bg-orange text-void' : 'border-edge'}`}>
                          {language === code && <Check className="h-3 w-3" />}
                        </span>
                        <span className="min-w-0 truncate font-bold">{name}</span>
                      </Tile>
                    ))}
                  </div>
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <div className="grid grid-cols-[1fr_1.6fr_1.2fr] gap-2">
                  <Field label={s.day}>
                    <select className="field" value={day || ''} onChange={(e) => setDay(Number(e.target.value))}>
                      <option value="" disabled>—</option>
                      {Array.from({ length: daysIn }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label={s.month}>
                    <select className="field" value={month || ''} onChange={(e) => setMonth(Number(e.target.value))}>
                      <option value="" disabled>—</option>
                      {months.map((m, i) => (
                        <option key={m} value={i + 1}>{m}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label={s.year}>
                    <select className="field" value={year || ''} onChange={(e) => setYear(Number(e.target.value))}>
                      <option value="" disabled>—</option>
                      {Array.from({ length: 100 }, (_, i) => thisYear - i).map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                {age !== null && (tooYoung ? <Alert>{s.tooYoung(MINIMUM_AGE)}</Alert> : <p className="text-center font-bold text-cyan">{s.age(age)}</p>)}
              </>
            )}

            {step === 2 && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  {(['MALE', 'FEMALE'] as const).map((g) => (
                    <Tile key={g} selected={gender === g} onClick={() => setGender(g)} className="flex-col justify-center py-6">
                      <UserRound className={`h-9 w-9 ${g === 'MALE' ? 'text-cyan' : 'text-magenta'}`} />
                      <span className="text-lg font-extrabold">{g === 'MALE' ? s.male : s.female}</span>
                    </Tile>
                  ))}
                </div>
                <Tile selected={gender === 'UNSPECIFIED'} onClick={() => setGender('UNSPECIFIED')} className="w-full justify-center">
                  <EyeOff className="h-5 w-5 text-ink-muted" />
                  <span className="font-bold">{s.unspecified}</span>
                </Tile>
              </div>
            )}
          </div>

          <div className="mt-8 flex gap-3">
            {step > 0 && (
              <button type="button" className="btn-ghost px-5" onClick={() => setStep(step - 1)} disabled={busy}>
                <Prev className="h-4 w-4" /> {s.back}
              </button>
            )}
            <button type="submit" disabled={!canGo || busy} className="btn-primary flex-1 py-4 text-base">
              {busy ? <Spinner className="text-void" /> : <>{step < 2 ? s.next : s.finish} <Next className="h-4 w-4" /></>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
