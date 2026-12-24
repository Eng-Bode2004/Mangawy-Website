import { useEffect, useState } from 'react';
import { appApi, type AppRelease } from '@/api/app';

const FRESH_MS = 60_000;
let known: { at: number; release: Promise<AppRelease | null> } | null = null;

/** One question for all the places that show the app, asked again after a minute. */
function newest() {
  if (!known || Date.now() - known.at > FRESH_MS) known = { at: Date.now(), release: appApi.newest().catch(() => null) };
  return known.release;
}

/** The newest published Android app; null: there is none, undefined: not known yet. Follows new uploads when you come back to the page. */
export function useAppRelease() {
  const [release, setRelease] = useState<AppRelease | null>();
  useEffect(() => {
    let on = true;
    const ask = () => {
      if (document.visibilityState === 'visible') void newest().then((r) => on && setRelease(r));
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      on = false;
      document.removeEventListener('visibilitychange', ask);
    };
  }, []);
  return release;
}
