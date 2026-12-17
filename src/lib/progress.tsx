import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api } from '@/api';
import { Progress, emptyProgress, type ProgressData } from '@/data/progress';
import { useSession } from './session';

interface ProgressState {
  progress: Progress;
  /** Bumps on every change so components re-render. */
  version: number;
  loaded: boolean;
}

const Ctx = createContext<ProgressState | null>(null);

/** Loads the signed-in account's history and saves changes (debounced). */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const { account } = useSession();
  const [data, setData] = useState<ProgressData | null>(null);
  const [version, setVersion] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    window.clearTimeout(timer.current); // never save one account's history into another
    setData(null);
    if (!account) return;
    api.loadProgress().then((d) => alive && setData(d), () => alive && setData(emptyProgress()));
    return () => {
      alive = false;
    };
  }, [account?.id]);

  const progress = useMemo(
    () =>
      new Progress(data ?? emptyProgress(), (d) => {
        setVersion((v) => v + 1);
        // Until the saved history has loaded, never write over it.
        if (!data) return;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => void api.saveProgress(d).catch(() => undefined), 400);
      }),
    [data],
  );

  return <Ctx.Provider value={{ progress, version, loaded: data !== null }}>{children}</Ctx.Provider>;
}

export function useProgress(): ProgressState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useProgress outside ProgressProvider');
  return v;
}
