// Mawy, the AI companion: the same /ai/companion/reply endpoint the app uses.
// Floating button on every app page; the conversation stays for the visit.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { mawyApi, type AnimeCard, type MawyEmotion } from '@/api/live';
import { useI18n } from '@/i18n/I18nProvider';
import { useTitlesText } from '@/i18n/titles';
import { Spinner } from '@/components/ui/Feedback';

interface Line {
  role: 'user' | 'mawy';
  text: string;
  titles?: AnimeCard[];
  suggestions?: string[];
  error?: boolean;
}

const FACES: Record<MawyEmotion, string> = { neutral: '🙂', happy: '😄', excited: '🤩', thinking: '🤔', surprised: '😮', wink: '😉', sad: '🥲' };
const SPOILER_KEY = 'mangawy_mawy_spoilers';

export function MawyChat() {
  const t = useTitlesText().mawy;
  const { lang, dir } = useI18n();
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [face, setFace] = useState<MawyEmotion>('happy');
  const [shield, setShield] = useState(() => localStorage.getItem(SPOILER_KEY) !== 'off');
  const [engine, setEngine] = useState<'claude' | 'catalogue' | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [lines, busy]);
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const ask = async (message: string) => {
    const m = message.trim();
    if (!m || busy) return;
    const history = lines.filter((l) => !l.error).slice(-12).map((l) => ({ role: l.role, text: l.text }));
    setLines((ls) => [...ls, { role: 'user', text: m }]);
    setText('');
    setBusy(true);
    setFace('thinking');
    try {
      const r = await mawyApi.reply({ message: m, locale: lang, spoilers: !shield, history });
      setLines((ls) => [...ls, { role: 'mawy', text: r.text, titles: r.titles, suggestions: r.suggestions }]);
      setFace(r.emotion);
      setEngine(r.engine);
    } catch {
      setLines((ls) => [...ls, { role: 'mawy', text: t.error, error: true }]);
      setFace('sad');
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(text);
  };

  const toggleShield = () => {
    const next = !shield;
    setShield(next);
    localStorage.setItem(SPOILER_KEY, next ? 'on' : 'off');
  };

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-24 end-4 z-40 flex items-center gap-2 rounded-full border border-cyan/40 bg-deep/90 py-2 pe-4 ps-2 font-bold shadow-neon backdrop-blur transition hover:border-cyan lg:bottom-6 lg:end-6"
        aria-label={t.open}
        data-testid="mawy-open"
      >
        <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-cyan/30 to-orange/30 text-xl">{FACES.happy}</span>
        {t.open}
      </button>
    );

  const last = [...lines].reverse().find((l) => l.role === 'mawy' && !l.error);

  return (
    <section
      dir={dir}
      className="fixed inset-x-3 bottom-24 z-40 flex max-h-[70vh] flex-col overflow-hidden rounded-2xl border border-cyan/30 bg-deep/95 shadow-2xl backdrop-blur-xl sm:inset-x-auto sm:end-6 sm:w-[400px] lg:bottom-6"
      aria-label={t.name}
      data-testid="mawy-panel"
    >
      <header className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-cyan/30 to-orange/30 text-2xl" aria-hidden>{FACES[face]}</span>
        <div className="min-w-0 flex-1">
          <p className="font-display font-black">{t.name}</p>
          {engine === 'catalogue' && <p className="text-[11px] text-ink-dim">{t.catalogueMode}</p>}
        </div>
        <button type="button" onClick={toggleShield} className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold ${shield ? 'text-mint' : 'text-ink-dim'}`} aria-pressed={shield} title={t.spoilers}>
          <ShieldCheck className="h-4 w-4" /> {t.spoilers}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:text-ink" aria-label={t.close}>
          <X className="h-4 w-4" />
        </button>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
        <Bubble role="mawy" text={t.hello} />
        {lines.map((l, i) => (
          <div key={i}>
            <Bubble role={l.role} text={l.text} error={l.error} />
            {!!l.titles?.length && (
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {l.titles.slice(0, 6).map((a) => (
                  <Link key={a.id} to={`/app/title/${a.id}`} onClick={() => setOpen(false)} className="w-24 shrink-0">
                    {a.coverUrl ? <img src={a.coverUrl} alt="" className="aspect-[2/3] w-full rounded-lg object-cover" /> : <div className="aspect-[2/3] w-full rounded-lg bg-white/5" />}
                    <p className="mt-1 line-clamp-2 text-xs font-bold">{a.title}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-sm text-ink-muted">
            <Spinner /> …
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="flex gap-2 overflow-x-auto px-4 pb-2">
        {(last?.suggestions?.length ? last.suggestions : lines.length ? [] : t.starters).slice(0, 4).map((s) => (
          <button key={s} type="button" className="chip shrink-0 text-xs" onClick={() => void ask(s)} disabled={busy}>
            <Sparkles className="h-3 w-3" /> {s}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex gap-2 border-t border-white/[0.06] p-3">
        <input ref={inputRef} className="field flex-1" placeholder={t.placeholder} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} aria-label={t.placeholder} />
        <button type="submit" className="btn-primary px-3" disabled={busy || !text.trim()} aria-label={t.send}>
          <Send className="h-4 w-4 rtl:-scale-x-100" />
        </button>
      </form>
    </section>
  );
}

function Bubble({ role, text, error }: { role: 'user' | 'mawy'; text: string; error?: boolean }) {
  return (
    <div className={`flex ${role === 'user' ? 'justify-end' : 'justify-start'}`}>
      <p
        dir="auto"
        className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 text-sm ${
          role === 'user' ? 'bg-orange/20 text-ink' : error ? 'border border-magenta/40 text-magenta' : 'bg-white/[0.06] text-ink'
        }`}
      >
        {text}
      </p>
    </div>
  );
}
