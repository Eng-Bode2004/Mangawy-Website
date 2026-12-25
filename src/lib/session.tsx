import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type Account } from '@/api';
import { live } from '@/api/live';

interface SessionState {
  /** undefined while loading, null when signed out. */
  account: Account | null | undefined;
  refresh: () => Promise<void>;
  setAccount: (a: Account | null) => void;
  signOut: () => Promise<void>;
}

const Ctx = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null | undefined>(undefined);

  const refresh = useCallback(async () => {
    const s = await api.session();
    setAccount(s?.account ?? null);
  }, []);

  useEffect(() => {
    void refresh();
    return api.subscribe(() => void refresh());
  }, [refresh]);

  // The server knows what kind of account this is (an otaku may have opened a shop on another device).
  useEffect(() => {
    void live.restore();
    const off = live.subscribe(() => {
      void api.session().then((s) => {
        if (s && live.email === s.account.email && live.role !== s.account.role) return api.setRole(live.role);
      });
    });
    return () => void off();
  }, []);

  const signOut = useCallback(async () => {
    await Promise.all([api.signOut(), live.signOut()]);
    setAccount(null);
  }, []);

  return <Ctx.Provider value={{ account, refresh, setAccount, signOut }}>{children}</Ctx.Provider>;
}

export function useSession(): SessionState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}

/** Signs out and goes to the landing page (leaving first, so the route guard doesn't send you to the login page). */
export function useSignOut() {
  const { signOut } = useSession();
  const navigate = useNavigate();
  return async () => {
    navigate('/', { replace: true });
    await signOut();
  };
}

/**
 * Set just before a new otaku account is signed in, so the sign-up and log-in
 * pages (signed-out only) send them to the profile questions (/welcome)
 * instead of the home page. Cleared when /welcome opens.
 */
const WELCOME_KEY = 'mangawy_welcome_next';
export const welcomeNext = {
  set: () => sessionStorage.setItem(WELCOME_KEY, '1'),
  clear: () => sessionStorage.removeItem(WELCOME_KEY),
  get pending() {
    return sessionStorage.getItem(WELCOME_KEY) === '1';
  },
};

/** The page someone was opening when they had to log in (?next=…); only pages of this website. */
export const nextPage = (params: URLSearchParams) => {
  const next = params.get('next');
  return next && /^\/(app|merchant|studio)(\/|$)/.test(next) ? next : null;
};
/** `path`, still carrying that page. */
export const withNext = (path: string, params: URLSearchParams) => {
  const next = nextPage(params);
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
};

/** Where each kind of account lands after signing in. */
export const homeFor = (a: Account) => ({ merchant: '/merchant', creator: '/studio', user: '/app' })[a.role];
