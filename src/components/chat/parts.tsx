// Small pieces the community pages share.
import { Globe, Lock, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { GroupCard, Person } from '@/api/community';
import { LiveError } from '@/api/live';
import { useCommunityText } from '@/i18n/community';
import { useI18n } from '@/i18n/I18nProvider';

const COLORS = ['#FF7A1A', '#00E5FF', '#FF2E88', '#3DFF9A', '#FFB347', '#9D7BFF', '#5AA9FF', '#FF8FAB'];
/** Always the same colour for the same person or group. */
export const colorOf = (id: string) => COLORS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length]!;

export function GroupIcon({ group, size = 48 }: { group: Pick<GroupCard, 'id' | 'emoji' | 'photo'>; size?: number }) {
  const c = colorOf(group.id);
  return group.photo ? (
    <img src={group.photo} alt="" className="shrink-0 rounded-2xl object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-2xl border" style={{ width: size, height: size, fontSize: size * 0.46, borderColor: `${c}55`, background: `linear-gradient(135deg, ${c}40, ${c}12)` }}>
      {group.emoji}
    </span>
  );
}

export function PersonIcon({ person, size = 32, online }: { person: Person | null; size?: number; online?: boolean }) {
  const c = person ? colorOf(person.id) : '#4D5573';
  return (
    <span aria-hidden className="relative grid shrink-0 place-items-center rounded-full font-black text-void" style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, ${c}, ${c}99)` }}>
      {person ? [...person.name][0]?.toUpperCase() : '?'}
      {online && <span className="absolute -bottom-0.5 -end-0.5 h-3 w-3 rounded-full border-2 border-deep bg-mint" />}
    </span>
  );
}

export function VisibilityTag({ group }: { group: Pick<GroupCard, 'visibility'> }) {
  const t = useCommunityText();
  const Icon = group.visibility === 'PUBLIC' ? Globe : Lock;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 text-xs font-bold ${group.visibility === 'PUBLIC' ? 'text-cyan' : 'text-plasma'}`}>
      <Icon className="h-3 w-3" /> {group.visibility === 'PUBLIC' ? t.public : t.private}
    </span>
  );
}

export function useMembersText() {
  const t = useCommunityText();
  const { num } = useI18n();
  return (n: number) => t.members(n, num(n));
}

export function useChatError() {
  const t = useCommunityText();
  const { t: common } = useI18n();
  return (e: unknown) => (e instanceof LiveError && (t.errors[String(e.details?.reason)] ?? t.errors[e.code])) || common.common.error;
}

/** A window over the page; Escape or a press outside closes it. */
export function Dialog({ title, onClose, children, side }: { title: string; onClose: () => void; children: ReactNode; side?: boolean }) {
  const t = useCommunityText();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      const all = document.querySelectorAll('[data-dialog]');
      // Only the window on top.
      if (all[all.length - 1] !== box.current) return;
      if (e.key === 'Escape') close.current();
      if (e.key !== 'Tab') return;
      const can = [...box.current!.querySelectorAll<HTMLElement>('button:not(:disabled), input:not([hidden]), textarea, a[href]')];
      const first = can[0];
      const last = can.at(-1);
      if (e.shiftKey ? document.activeElement === first || document.activeElement === box.current : document.activeElement === last) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      before?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div className={`fixed inset-0 z-[60] flex ${side ? 'justify-end' : 'items-end justify-center sm:items-center sm:p-6'}`}>
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={box}
        data-dialog
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`relative flex w-full flex-col overflow-hidden border-white/10 bg-deep shadow-2xl outline-none ${side ? 'h-full max-w-md border-s' : 'max-h-[92dvh] max-w-lg animate-rise rounded-t-3xl border sm:rounded-3xl'}`}
      >
        <header className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5">
          <h2 className="truncate font-display text-lg font-black">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t.chat.close} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink-muted hover:bg-white/5 hover:text-ink">
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="min-h-0 flex-1 slim-scroll overflow-y-auto overscroll-contain px-5 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
}

/** `await ask(question, button)`: true when they agree. Put `dialog` in the page. */
export function useConfirm() {
  const t = useCommunityText();
  const [open, setOpen] = useState<{ text: string; yes: string; answer: (v: boolean) => void } | null>(null);
  const ask = useCallback((text: string, yes: string) => new Promise<boolean>((answer) => setOpen({ text, yes, answer })), []);
  const done = (v: boolean) => {
    open?.answer(v);
    setOpen(null);
  };
  const dialog = open && (
    <Dialog title={open.yes} onClose={() => done(false)}>
      <p className="font-semibold">{open.text}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" className="btn-ghost" onClick={() => done(false)}>{t.form.cancel}</button>
        <button type="button" className="btn-danger" onClick={() => done(true)}>{open.yes}</button>
      </div>
    </Dialog>
  );
  return { ask, dialog };
}

export function Switch({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-4 rounded-xl px-1 py-2 text-start disabled:opacity-60">
      <span>
        <span className="block font-bold">{label}</span>
        {hint && <span className="block text-sm text-ink-muted">{hint}</span>}
      </span>
      <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition ${checked ? 'justify-end bg-orange' : 'justify-start bg-white/15'}`}>
        <span className="h-5 w-5 rounded-full bg-white shadow" />
      </span>
    </button>
  );
}

export const EMOJIS = [...'😀😂🤣😍🥰😘😎🤩🥳😭😢😡😱🤔🙄😴🤯😈💀👻🤝👍👎👏🙏💪👀🫶❤🔥✨⚡💯🎉🎬📺📖🍿🍜🍥🏆👑⚔🗡🛡🏴🐉🦊🐱🌸🌙⭐'].map((e) => ('❤⚔🗡🛡'.includes(e) ? `${e}\ufe0f` : e));

export function EmojiGrid({ onPick, picked }: { onPick: (e: string) => void; picked?: string }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1">
      {EMOJIS.map((e) => (
        <button key={e} type="button" aria-pressed={picked === undefined ? undefined : picked === e} onClick={() => onPick(e)} className={`grid h-10 place-items-center rounded-lg text-2xl transition hover:bg-white/10 ${picked === e ? 'bg-orange/25 ring-1 ring-orange' : ''}`}>
          {e}
        </button>
      ))}
    </div>
  );
}

/** A picked picture, made small enough to send (3 MB at most on the server). */
export async function preparePicture(file: File): Promise<Blob> {
  const { shrinkImage } = await import('@/lib/images');
  const [head = '', data = ''] = (await shrinkImage(file, 1600, 0.82)).split(',');
  return new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: /^data:([^;,]+)/.exec(head)?.[1] ?? 'image/jpeg' });
}
