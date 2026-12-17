// One sign-in for the whole website. Accounts live on the real Mangawy server
// (the same ones the app uses), so signing in here also signs in streaming.
// The website's browser-only demo accounts (shops, admin samples) still work:
// they are tried when the real server does not know the email and password.
import { api, type Session } from '@/api';
import { live, LiveError } from '@/api/live';
import { welcomeNext } from '@/lib/session';

export type SignInResult = { session: Session } | { twoFactor: string };

const linkLocal = (email: string, password: string, name: string) => api.linkLiveAccount({ email, password, name });
const liveName = () => live.me?.profile?.displayName || live.me?.user.username || '';

const wrongPassword = (e: unknown) => e instanceof LiveError && e.code === 'INVALID_CREDENTIALS';

/**
 * Accounts made on the website before it used the real server exist only in
 * this browser. When the email and password are right for one of those, the
 * same account is created on the real server, so streaming works with it.
 * False when the real server already has that email (with another password).
 */
async function promoteLocal(name: string, email: string, password: string): Promise<boolean> {
  try {
    await registerLive(name, email, password);
    return true;
  } catch (e) {
    if (e instanceof LiveError && e.code === 'CONFLICT' && e.field === 'email') return false;
    throw e;
  }
}

export class PasswordMismatchError extends Error {}

/**
 * The streaming sign-in on watch pages. Accepts the real account, and a
 * website-only account (which it turns into a real one).
 */
export async function signInForStreaming(email: string, password: string): Promise<{ twoFactor: string } | null> {
  try {
    return await live.signIn(email, password);
  } catch (e) {
    if (!wrongPassword(e)) throw e;
    const local = await api.checkPassword(email, password);
    if (!local || local.role !== 'user') throw e;
    if (await promoteLocal(local.name, email, password)) return null;
    throw new PasswordMismatchError('This email already has a Mangawy account with a different password. Use the password you set in the Mangawy app.');
  }
}

export async function signInEverywhere(email: string, password: string): Promise<SignInResult> {
  let liveError: unknown;
  try {
    const r = await live.signIn(email, password);
    if (r) return r;
    return { session: await linkLocal(email, password, liveName()) };
  } catch (e) {
    liveError = e;
  }
  try {
    const session = await api.signIn(email, password);
    // A website-only otaku account: give it its real twin so episodes play without a second sign-in.
    if (wrongPassword(liveError) && session.account.role === 'user') await promoteLocal(session.account.name, email, password).catch(() => false);
    return { session };
  } catch (local) {
    // "Wrong email or password" from both, or the server is down: the local answer is the clearer one.
    const plain = !(liveError instanceof LiveError) || liveError.code === 'INVALID_CREDENTIALS' || liveError.code === 'NETWORK';
    throw plain ? local : liveError;
  }
}

export async function finishTwoFactor(challenge: string, code: string, email: string, password: string): Promise<Session> {
  await live.signInTwoFactor(challenge, code);
  return linkLocal(email, password, liveName());
}

// Google accounts have no password: the website's local profile gets a random one it never asks for.
const randomSecret = () => `${crypto.randomUUID()}${crypto.randomUUID()}`;
const liveEmail = () => live.me?.user.email ?? `${live.me?.user.username ?? 'otaku'}@google.mangawy`;

/** Signs up or logs in with Google. `profileNeeded` sends a new otaku to the profile questions. */
export async function signInWithGoogle(idToken: string, language: string): Promise<{ twoFactor: string } | { session: Session; profileNeeded: boolean }> {
  const r = await live.signInWithGoogle(idToken, language);
  if ('twoFactor' in r) return r;
  const profileNeeded = r.isNewUser || live.needsProfile;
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

/** Creates the real account (picking a free username from the name), then the local profile. */
export async function signUpEverywhere(name: string, email: string, password: string): Promise<Session> {
  await registerLive(name, email, password);
  welcomeNext.set(); // profile questions next
  return linkLocal(email, password, name);
}

/** Registers on the real server, picking a free username from the name. */
async function registerLive(name: string, email: string, password: string) {
  const base = usernameFrom(name, email);
  for (let attempt = 0; ; attempt++) {
    const username = attempt === 0 ? base : `${base}_${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      await live.register(username, email, password);
      break;
    } catch (e) {
      if (attempt < 4 && e instanceof LiveError && e.code === 'CONFLICT' && e.field === 'username') continue;
      throw e;
    }
  }
}
