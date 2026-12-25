import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clapperboard, Eye, EyeOff, House, Store, UserRound } from 'lucide-react';
import { ApiError, type Role, type Session } from '@/api';
import { live, LiveError } from '@/api/live';
import { finishGoogleTwoFactor, finishTwoFactor, signInEverywhere, signInWithGoogle, signUpEverywhere } from '@/lib/accountAuth';
import { GoogleButton, googleEnabled } from '@/components/auth/GoogleButton';
import { useStreamText } from '@/i18n/stream';
import { useCreatorsText } from '@/i18n/creators';
import { useI18n } from '@/i18n/I18nProvider';
import { homeFor, nextPage, useSession, withNext } from '@/lib/session';
import { Logo } from '@/components/ui/Logo';
import { LangToggle } from '@/components/ui/LangToggle';
import { Field, TextInput } from '@/components/ui/Field';
import { Alert, Spinner } from '@/components/ui/Feedback';

function AuthLayout({ art, children }: { art: string; children: ReactNode }) {
  const { t, dir } = useI18n();
  const Back = dir === 'rtl' ? ArrowRight : ArrowLeft;
  return (
    <div className="grid grid-cols-1 min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden lg:block">
        <img src={art} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-void via-void/30 to-transparent" />
        <div className="absolute inset-0 scanlines opacity-50" />
        <div className="brackets absolute inset-6 rounded-2xl border border-white/10" />
      </div>
      <div className="relative flex min-w-0 flex-col overflow-x-clip px-5 py-6 sm:px-10">
        <div className="absolute inset-x-[-40%] bottom-0 h-1/3 grid-floor opacity-20" />
        <div className="relative flex items-center justify-between gap-3">
          <Logo compactOnPhone />
          <div className="flex items-center gap-2">
            <Link to="/" className="btn-ghost px-3 py-2 text-sm" aria-label={t.auth.home}>
              <Back className="h-4 w-4" />
              <House className="h-4 w-4" />
              <span className="hidden min-[380px]:inline">{t.auth.home}</span>
            </Link>
            <LangToggle />
          </div>
        </div>
        <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
      </div>
    </div>
  );
}

function PasswordInput({ value, onChange, invalid, autoComplete }: { value: string; onChange: (v: string) => void; invalid?: boolean; autoComplete: string }) {
  const [show, setShow] = useState(false);
  const { t } = useI18n();
  return (
    <div className="relative">
      <TextInput type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} invalid={invalid} autoComplete={autoComplete} required className="pe-12" />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 end-0 grid w-12 place-items-center text-ink-dim hover:text-ink" aria-label={show ? t.auth.hidePassword : t.auth.showPassword}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function useErrorText() {
  const { t } = useI18n();
  return (e: unknown): { text: string; field?: string } => {
    if (e instanceof LiveError) {
      if (e.code === 'CONFLICT' && e.field === 'email') return { text: t.auth.errTaken, field: 'email' };
      if (e.code === 'INVALID_CREDENTIALS') return { text: t.auth.errCredentials };
      return { text: e.message, field: e.field };
    }
    if (e instanceof ApiError) {
      const byField: Record<string, string> = { name: t.auth.errName, email: t.auth.errEmail, password: t.auth.errPassword };
      if (e.code === 'bad_credentials') return { text: t.auth.errCredentials };
      if (e.code === 'invalid_input' && e.field) return { text: byField[e.field] ?? t.common.error, field: e.field };
    }
    return { text: t.common.error };
  };
}

/** "or" line between Google and the email form. */
function OrLine({ text }: { text: string }) {
  return (
    <div className="my-6 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.2em] text-ink-dim">
      <span className="h-px flex-1 bg-edge" />
      {text}
      <span className="h-px flex-1 bg-edge" />
    </div>
  );
}

/**
 * Google sign-up / log-in. A new otaku (or one who never answered the profile
 * questions) goes to /welcome next; others go where they were heading.
 */
function useGoogleSignIn(onTwoFactor: (challenge: string) => void, params: URLSearchParams, role: Role = 'user') {
  const { t, lang } = useI18n();
  const { setAccount } = useSession();
  const navigate = useNavigate();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const onToken = async (idToken: string) => {
    setBusy(true);
    setError(undefined);
    try {
      const r = await signInWithGoogle(idToken, lang, role);
      if ('twoFactor' in r) return onTwoFactor(r.twoFactor);
      navigate(r.profileNeeded ? withNext('/welcome', params) : nextPage(params) ?? homeFor(r.session.account), { replace: true });
      setAccount(r.session.account);
    } catch (e) {
      // Google's answer refused or Google sign-in off: say it in the site's language.
      const code = (e as { code?: string }).code;
      setError(code === 'INVALID_TOKEN' || code === 'PROVIDER_NOT_CONFIGURED' ? t.auth.google.failed : errorText(e).text);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, onToken, onError: () => setError(t.auth.google.failed) };
}

export function LoginPage() {
  const { t, dir } = useI18n();
  const { setAccount } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  // Set when the account has two-step sign-in: the authenticator code comes next.
  const [challenge, setChallenge] = useState<string | null>(null);
  const [viaGoogle, setViaGoogle] = useState(false);
  const [code, setCode] = useState('');
  const { lang } = useI18n();
  const google = useGoogleSignIn((c) => {
    setViaGoogle(true);
    setChallenge(c);
  }, params);
  const s2 = useStreamText();
  const errorText = useErrorText();
  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const enter = (s: Session) => {
    setAccount(s.account);
    navigate(nextPage(params) ?? homeFor(s.account), { replace: true });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      if (challenge) return enter(viaGoogle ? await finishGoogleTwoFactor(challenge, code) : await finishTwoFactor(challenge, code, email, password));
      const r = await signInEverywhere(email, password);
      if ('twoFactor' in r) setChallenge(r.twoFactor);
      else enter(r.session);
    } catch (err) {
      setError(errorText(err).text);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout art="/art/auth_login.gif">
      <p className="hud-label">{t.auth.loginKicker}</p>
      <h1 className="mt-2 font-display text-3xl font-black sm:text-4xl">{t.auth.loginTitle}</h1>
      <p className="mt-2 text-ink-muted">{t.auth.loginCopy}</p>
      {googleEnabled && !challenge && (
        <div className="mt-8">
          {google.error && <div className="mb-3"><Alert>{google.error}</Alert></div>}
          {google.busy ? <div className="flex justify-center py-2"><Spinner /></div> : <GoogleButton lang={lang} context="signin" onToken={google.onToken} onError={google.onError} />}
          <OrLine text={t.auth.google.or} />
        </div>
      )}
      <form onSubmit={submit} className={`${googleEnabled && !challenge ? '' : 'mt-8 '}space-y-5`} noValidate>
        {params.get('reset') === 'done' && !error && <Alert kind="info">{t.auth.forgot.done}</Alert>}
        {error && <Alert>{error}</Alert>}
        {challenge ? (
          <Field label={s2.account.code}>
            <TextInput inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" required dir="ltr" autoFocus />
          </Field>
        ) : (
          <>
            <Field label={t.auth.email}>
              <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required dir="ltr" placeholder="you@example.com" />
            </Field>
            <Field label={t.auth.password}>
              <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" />
            </Field>
            <div className="-mt-2 text-end">
              <Link to={`/forgot-password${email ? `?email=${encodeURIComponent(email)}` : ''}`} className="text-sm font-bold text-cyan hover:underline">{t.auth.forgot.link}</Link>
            </div>
          </>
        )}
        <button type="submit" disabled={busy || (challenge ? code.trim().length < 6 : !email || !password)} className="btn-primary w-full py-4 text-base">
          {busy ? <Spinner className="text-void" /> : <>{t.auth.loginButton} <Arrow className="h-4 w-4" /></>}
        </button>
      </form>
      <p className="mt-6 text-center text-ink-muted">
        {t.auth.noAccount}{' '}
        <Link to={withNext('/signup', params)} className="font-bold text-plasma hover:underline">{t.auth.signupLink}</Link>
      </p>
    </AuthLayout>
  );
}

export function SignupPage() {
  const { t, dir, lang } = useI18n();
  const { setAccount } = useSession();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // Google accounts with two-step sign-in finish on the log-in page.
  const role = (['user', 'merchant', 'creator'] as const).find((r) => r === params.get('role')) ?? null;
  const creators = useCreatorsText();
  const google = useGoogleSignIn(() => navigate(withNext('/login', params), { replace: true }), params, role ?? 'user');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field?: string }>();
  const errorText = useErrorText();
  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const Back = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!role) return;
    setBusy(true);
    setError(undefined);
    try {
      if (name.trim().length < 2) throw new ApiError('invalid_input', 'name', 'name');
      const s = await signUpEverywhere(name.trim(), email, password, role);
      // An otaku answers the profile questions next (country, language, birthday, gender), as in the app.
      navigate(role === 'user' ? withNext('/welcome', params) : homeFor(s.account), { replace: true });
      setAccount(s.account);
    } catch (err) {
      const problem = errorText(err);
      // The same person can sell too: they log in and open the shop from their profile.
      const taken = { user: t.auth.errTaken, merchant: t.auth.errTakenShop, creator: creators.signup.taken }[role];
      setError(problem.text === t.auth.errTaken ? { ...problem, text: taken } : problem);
    } finally {
      setBusy(false);
    }
  };

  if (!role) {
    const classes = [
      { key: 'user' as const, icon: UserRound, c: t.classes.otaku, tint: 'hover:border-cyan/60 hover:shadow-neon-cyan', text: 'text-cyan' },
      { key: 'merchant' as const, icon: Store, c: t.classes.merchant, tint: 'hover:border-orange/60 hover:shadow-neon', text: 'text-orange' },
      { key: 'creator' as const, icon: Clapperboard, c: creators.class, tint: 'hover:border-[#8B5CF6]/70 hover:shadow-[0_0_24px_rgba(139,92,246,.4)]', text: 'text-[#B79CFF]' },
    ];
    return (
      <AuthLayout art="/art/auth_choice.gif">
        <p className="hud-label">{t.auth.signupKicker}</p>
        <h1 className="mt-2 font-display text-3xl font-black sm:text-4xl">{t.classes.title}</h1>
        <p className="mt-2 text-ink-muted">{t.auth.chooseCopy}</p>
        <div className="mt-8 space-y-4">
          {classes.map(({ key, icon: Icon, c, tint, text }) => (
            <button key={key} type="button" onClick={() => setParams((p) => { p.set('role', key); return p; })} className={`panel brackets cut group flex w-full items-center gap-4 p-5 text-start transition duration-300 hover:-translate-y-0.5 ${tint}`}>
              <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/5 ${text}`}>
                <Icon className="h-7 w-7" />
              </span>
              <span className="flex-1">
                <span className="block font-hud text-[11px] uppercase tracking-[0.2em] text-ink-dim">{c.tag}</span>
                <span className="block text-xl font-extrabold">{c.name}</span>
                <span className="mt-1 block text-sm text-ink-muted">{c.copy}</span>
              </span>
              <Arrow className="h-5 w-5 text-ink-dim transition group-hover:text-ink" />
            </button>
          ))}
        </div>
        <p className="mt-8 text-center text-ink-muted">
          {t.auth.haveAccount} <Link to={withNext('/login', params)} className="font-bold text-plasma hover:underline">{t.auth.loginLink}</Link>
        </p>
      </AuthLayout>
    );
  }

  const words = {
    user: { tag: t.classes.otaku.tag, title: t.auth.signupUserTitle, copy: t.auth.signupUserCopy, name: t.auth.name, button: t.auth.signupButton },
    merchant: { tag: t.classes.merchant.tag, title: t.auth.signupMerchantTitle, copy: t.auth.signupMerchantCopy, name: t.auth.ownerName, button: t.auth.signupMerchantButton },
    creator: { tag: creators.class.tag, ...creators.signup },
  }[role];
  return (
    <AuthLayout art={role === 'user' ? '/art/auth_choice.gif' : '/art/auth_signup.gif'}>
      <button type="button" onClick={() => setParams((p) => { p.delete('role'); return p; })} className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-ink-muted hover:text-ink">
        <Back className="h-4 w-4" /> {t.auth.changeClass}
      </button>
      <p className="hud-label">{words.tag}</p>
      <h1 className="mt-2 font-display text-3xl font-black sm:text-4xl">{words.title}</h1>
      <p className="mt-2 text-ink-muted">{words.copy}</p>
      {googleEnabled && (
        <div className="mt-8">
          {google.error && <div className="mb-3"><Alert>{google.error}</Alert></div>}
          {google.busy ? <div className="flex justify-center py-2"><Spinner /></div> : <GoogleButton lang={lang} context="signup" onToken={google.onToken} onError={google.onError} />}
          <OrLine text={t.auth.google.or} />
        </div>
      )}
      <form onSubmit={submit} className={`${googleEnabled ? '' : 'mt-8 '}space-y-5`} noValidate>
        {error && !error.field && <Alert>{error.text}</Alert>}
        <Field label={words.name} error={error?.field === 'name' ? error.text : undefined}>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required invalid={error?.field === 'name'} />
        </Field>
        <Field label={t.auth.email} error={error?.field === 'email' ? error.text : undefined}>
          <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required dir="ltr" invalid={error?.field === 'email'} placeholder="you@example.com" />
        </Field>
        <Field label={t.auth.password} error={error?.field === 'password' ? error.text : undefined} hint={t.auth.passwordHint}>
          <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" invalid={error?.field === 'password'} />
        </Field>
        <button type="submit" disabled={busy} className="btn-primary w-full py-4 text-base">
          {busy ? <Spinner className="text-void" /> : <>{words.button} <Arrow className="h-4 w-4" /></>}
        </button>
      </form>
      <p className="mt-6 text-center text-ink-muted">
        {t.auth.haveAccount} <Link to={withNext('/login', params)} className="font-bold text-plasma hover:underline">{t.auth.loginLink}</Link>
      </p>
    </AuthLayout>
  );
}

/**
 * Forgot password: email → emailed code → new password, then back to log in.
 * The reset email's link (/reset-password?token=…) opens straight at the new password.
 */
export function ForgotPasswordPage() {
  const { t, dir } = useI18n();
  const f = t.auth.forgot;
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const linkToken = params.get('token');
  const [stage, setStage] = useState<'email' | 'code' | 'password'>(linkToken ? 'password' : 'email');
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [code, setCode] = useState('');
  const [token, setToken] = useState(linkToken ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [sentAgain, setSentAgain] = useState(false);
  const errorText = useErrorText();
  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const Back = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await fn();
    } catch (err) {
      setError(
        err instanceof LiveError
          ? err.code === 'INVALID_TOKEN' && err.field === 'code' && !/many/i.test(err.message) ? f.badCode : errorText(err).text
          : err instanceof Error && err.message === f.linkExpired ? f.linkExpired : errorText(err).text,
      );
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (stage === 'email') {
      return run(async () => {
        await live.sendResetCode(email.trim());
        setSentAgain(false);
        setStage('code');
      });
    }
    if (stage === 'code') {
      return run(async () => {
        setToken(await live.verifyResetCode(email.trim(), code.trim()));
        setStage('password');
      });
    }
    if (password !== confirm) return setError(f.mismatch);
    return run(async () => {
      try {
        await live.resetPassword(token, password);
      } catch (err) {
        // An expired or used link: start over with the email.
        if (err instanceof LiveError && (err.code === 'INVALID_TOKEN' || err.status === 401)) {
          setStage('email');
          setToken('');
          setPassword('');
          setConfirm('');
          throw new Error(f.linkExpired);
        }
        throw err;
      }
      navigate(`/login?reset=done`, { replace: true });
    });
  };

  const title = stage === 'email' ? f.title : stage === 'code' ? f.codeTitle : f.newTitle;
  const copy = stage === 'email' ? f.copy : stage === 'code' ? f.codeCopy(email.trim()) : f.newCopy;
  const button = stage === 'email' ? f.send : stage === 'code' ? f.verify : f.save;
  const ready = stage === 'email' ? /.+@.+\..+/.test(email) : stage === 'code' ? code.trim().length >= 4 : password.length >= 8 && confirm.length >= 8;

  return (
    <AuthLayout art="/art/auth_login.gif">
      <Link to="/login" className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-ink-muted hover:text-ink">
        <Back className="h-4 w-4" /> {f.back}
      </Link>
      <p className="hud-label">{f.kicker}</p>
      <h1 className="mt-2 font-display text-3xl font-black sm:text-4xl">{title}</h1>
      <p className="mt-2 text-ink-muted">{copy}</p>
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        {error && <Alert>{error}</Alert>}
        {sentAgain && !error && <Alert kind="info">{f.codeCopy(email.trim())}</Alert>}
        {stage === 'email' && (
          <Field label={t.auth.email}>
            <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required dir="ltr" placeholder="you@example.com" autoFocus />
          </Field>
        )}
        {stage === 'code' && (
          <Field label={f.code}>
            <TextInput inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoComplete="one-time-code" required dir="ltr" maxLength={8} autoFocus className="text-center font-mono text-xl tracking-[0.5em]" />
          </Field>
        )}
        {stage === 'password' && (
          <>
            <Field label={f.newPassword} hint={t.auth.passwordHint}>
              <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" />
            </Field>
            <Field label={f.confirm} error={confirm && password !== confirm ? f.mismatch : undefined}>
              <PasswordInput value={confirm} onChange={setConfirm} autoComplete="new-password" invalid={!!confirm && password !== confirm} />
            </Field>
          </>
        )}
        <button type="submit" disabled={busy || !ready} className="btn-primary w-full py-4 text-base">
          {busy ? <Spinner className="text-void" /> : <>{button} <Arrow className="h-4 w-4" /></>}
        </button>
      </form>
      {stage === 'code' && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
          <button
            type="button"
            disabled={busy}
            className="font-bold text-plasma hover:underline disabled:opacity-50"
            onClick={() => run(async () => { await live.sendResetCode(email.trim()); setCode(''); setSentAgain(true); })}
          >
            {f.resend}
          </button>
          <button type="button" className="font-bold text-ink-muted hover:text-ink" onClick={() => { setStage('email'); setCode(''); setError(undefined); setSentAgain(false); }}>
            {f.changeEmail}
          </button>
        </div>
      )}
    </AuthLayout>
  );
}
