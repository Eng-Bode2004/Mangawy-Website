import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, Loader2, TriangleAlert } from 'lucide-react';

export function Spinner({ className = '' }: { className?: string }) {
  return <Loader2 className={`h-5 w-5 animate-spin text-orange ${className}`} />;
}

export function PageLoader() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <Spinner className="h-8 w-8" />
    </div>
  );
}

export function Empty({ icon, title, copy, action }: { icon?: ReactNode; title: string; copy?: string; action?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-center overflow-hidden px-6 py-14 text-center">
      <div className="pointer-events-none absolute left-1/2 top-6 h-32 w-32 -translate-x-1/2 rounded-full bg-orange/20 blur-3xl" />
      {icon && (
        <div className="relative mb-4 grid h-16 w-16 place-items-center rounded-2xl border border-orange/30 bg-gradient-to-br from-orange/20 to-cyan/10 text-orange shadow-[0_0_30px_-6px_rgba(255,122,26,.6)]">
          <span className="absolute inset-0 animate-ping rounded-2xl border border-orange/20 [animation-duration:2.6s]" />
          {icon}
        </div>
      )}
      <h3 className="relative text-lg font-extrabold">{title}</h3>
      {copy && <p className="mt-2 max-w-md text-ink-muted">{copy}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'info'; children: ReactNode }) {
  return (
    <div role="alert" className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm font-semibold ${kind === 'error' ? 'border-magenta/40 bg-magenta/10 text-magenta' : 'border-cyan/30 bg-cyan/10 text-cyan-200'}`}>
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

type ToastFn = (text: string) => void;
const ToastCtx = createContext<ToastFn>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const show = useCallback<ToastFn>((text) => {
    const id = Date.now() + Math.random();
    setToasts((l) => [...l, { id, text }]);
    window.setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), Math.max(3200, text.length * 65));
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex flex-col items-center gap-2 px-4 lg:bottom-6" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="panel flex animate-rise items-center gap-2.5 px-4 py-3 text-sm font-bold">
            <CheckCircle2 className="h-4 w-4 text-mint" />
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
