// One sign-in for the whole website. Accounts live on the Mangawy server (the
// same ones the app uses); the browser keeps a copy with the photo, badge and
// watch / read progress.
import { api, type Role, type Session } from '@/api';
import { live, LiveError, type AccountType } from '@/api/live';
import { welcomeNext } from '@/lib/session';
import { forgetTours } from '@/lib/tour';

const TYPES: Record<Role, AccountType> = { user: 'USER', merchant: 'MERCHANT', creator: 'CREATOR' };

export type SignInResult = { session: Session } | { twoFactor: string };

const linkLocal = (email: string, password: string, name: string) => api.linkLiveAccount({ email, password, name, role: live.role });
const liveName = () => live.me?.profile?.displayName || live.me?.user.username || '';

const wrongPassword = (e: unknown) => e instanceof LiveError && e.code === 'INVALID_CREDENTIALS';

export async function signInEverywhere(email: string, password: string): Promise<SignInResult> {
  let liveError: unknown;
  try {
    const r = await live.signIn(email, password);
    if (r) return r;
    return { session: await linkLocal(email, password, liveName()) };
  } catch (e) {
    liveError = e;
  }
  if (wrongPassword(liveError)) {
    // Shop owners used to exist only in this browser: move them to the server.
    // No other copy is ever registered again: it can outlive the account (an
    // admin deleted it) or its password.
    const copy = await api.checkPassword(email, password);
    if (!copy || copy.onServer || copy.account.role !== 'merchant') throw liveError;
    try {
      await registerLive(copy.account.name, email, password, 'MERCHANT');
    } catch (e) {
      // The email belongs to an account with another password.
      throw e instanceof LiveError && e.code === 'CONFLICT' ? liveError : e;
    }
    return { session: await linkLocal(email, password, copy.account.name) };
  }
  // The server is down: open the browser's copy, so reading still works.
  if (liveError instanceof LiveError && liveError.code !== 'NETWORK') throw liveError;
  try {
    return { session: await api.signIn(email, password) };
  } catch {
    throw liveError;
  }
}

export async function finishTwoFactor(challenge: string, code: string, email: string, password: string): Promise<Session> {
  await live.signInTwoFactor(challenge, code);
  return linkLocal(email, password, liveName());
}

// Google accounts have no password: the website's local profile gets a random one it never asks for.
const randomSecret = () => `${crypto.randomUUID()}${crypto.randomUUID()}`;
const liveEmail = () => live.email ?? '';

/**
 * Signs up or logs in with Google. A new account is an otaku or, from their
 * sign-ups, a shop owner or a creator. `profileNeeded` sends an otaku to the profile questions.
 */
export async function signInWithGoogle(idToken: string, language: string, role: Role = 'user'): Promise<{ twoFactor: string } | { session: Session; profileNeeded: boolean }> {
  const r = await live.signInWithGoogle(idToken, language, TYPES[role]);
  if ('twoFactor' in r) return r;
  if (r.isNewUser) forgetTours(liveEmail());
  const profileNeeded = live.role === 'user' && (r.isNewUser || live.needsProfile);
  if (profileNeeded) welcomeNext.set();
  return { session: await linkLocal(liveEmail(), randomSecret(), liveName()), profileNeeded };
}

export async function finishGoogleTwoFactor(challenge: string, code: string): Promise<Session> {
  await live.signInTwoFactor(challenge, code);
  return linkLocal(liveEmail(), randomSecret(), liveName());
}

/** a–z, 0–9, dots and underscores, 3–30 long (the server's username rule). */
function usernameFrom(name: string, email: string) {
  const clean = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9_.]+/g, '_').replace(/^[_.]+|[_.]+$/g, '').slice(0, 24);
  const base = clean(name) || clean(email.split('@')[0] ?? '');
  return base.length >= 3 ? base : `otaku_${base}`.slice(0, 24);
}

/** Creates the account on the server (an otaku, a shop owner or a creator), then the local profile. */
export async function signUpEverywhere(name: string, email: string, password: string, role: Role = 'user'): Promise<Session> {
  await registerLive(name, email, password, TYPES[role]);
  forgetTours(live.email ?? email);
  if (role === 'user') welcomeNext.set(); // profile questions next
  return linkLocal(email, password, name);
}

/** Registers on the real server, picking a free username from the name. */
async function registerLive(name: string, email: string, password: string, accountType: AccountType) {
  const base = usernameFrom(name, email);
  for (let attempt = 0; ; attempt++) {
    const username = attempt === 0 ? base : `${base}_${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      await live.register(username, email, password, accountType, name.trim().slice(0, 50) || undefined);
      break;
    } catch (e) {
      if (attempt < 4 && e instanceof LiveError && e.code === 'CONFLICT' && e.field === 'username') continue;
      throw e;
    }
  }
}
