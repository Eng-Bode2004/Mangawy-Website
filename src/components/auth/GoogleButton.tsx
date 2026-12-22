import { useEffect, useRef } from 'react';

// Google's own "Continue with Google" button (Google Identity Services). It hands
// back an ID token, which the Mangawy backend checks against GOOGLE_CLIENT_IDS.
// Shown only when the website is built with VITE_GOOGLE_CLIENT_ID.
const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || '';
export const googleEnabled = !!CLIENT_ID;

interface GoogleIdApi {
  initialize(o: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: 'popup'; context?: 'signin' | 'signup'; itp_support?: boolean }): void;
  renderButton(el: HTMLElement, o: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

let loader: Promise<void> | null = null;
function loadGoogle(): Promise<void> {
  loader ??= new Promise<void>((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loader = null;
      reject(new Error('Google sign-in could not load.'));
    };
    document.head.appendChild(s);
  });
  return loader;
}

export function GoogleButton({ lang, context, onToken, onError }: { lang: string; context: 'signin' | 'signup'; onToken: (idToken: string) => void; onError: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onToken, onError });
  handlers.current = { onToken, onError };

  useEffect(() => {
    if (!CLIENT_ID) return;
    let alive = true;
    loadGoogle()
      .then(() => {
        const el = box.current;
        const g = window.google?.accounts.id;
        if (!alive || !el || !g) return;
        g.initialize({
          client_id: CLIENT_ID,
          ux_mode: 'popup',
          context,
          itp_support: true,
          callback: (r) => (r.credential ? handlers.current.onToken(r.credential) : handlers.current.onError()),
        });
        el.innerHTML = '';
        g.renderButton(el, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: context === 'signup' ? 'signup_with' : 'continue_with',
          logo_alignment: 'center',
          locale: lang,
          width: Math.max(220, Math.min(400, Math.round(el.getBoundingClientRect().width) || 360)),
        });
      })
      .catch(() => alive && handlers.current.onError());
    return () => {
      alive = false;
    };
  }, [lang, context]);

  if (!CLIENT_ID) return null;
  // Light colour scheme for Google's frame only: in a dark-scheme page the browser
  // paints the frame's background white, a box around the button.
  return <div ref={box} style={{ colorScheme: 'light' }} className="flex min-h-[44px] w-full justify-center overflow-hidden rounded-full" />;
}
