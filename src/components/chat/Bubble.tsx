// One message.
import { Ban, Check, CheckCheck, ChevronDown, Clock3, Copy, ImageOff, Pencil, Pin, PinOff, Reply, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { chatImage, type ChatMessage, type Member } from '@/api/community';
import { useCommunityText } from '@/i18n/community';
import { useI18n } from '@/i18n/I18nProvider';
import type { Line } from '@/lib/community';
import { Spinner } from '@/components/ui/Feedback';
import { Dialog, EmojiGrid, PersonIcon, colorOf } from './parts';

export const QUICK = ['❤️', '😂', '🔥', '😮', '😢', '👍'];
export const EDIT_MS = 15 * 60_000;

export interface BubbleActions {
  reply: (m: ChatMessage) => void;
  react: (m: ChatMessage, emoji: string | null) => void;
  edit: (m: ChatMessage) => void;
  copy: (m: ChatMessage) => void;
  remove: (m: ChatMessage) => void;
  pin: (m: ChatMessage, pinned: boolean) => void;
  jump: (seq: number) => void;
  view: (url: string) => void;
  retry: (l: Line) => void;
  discard: (l: Line) => void;
}

/** Web addresses become links; ones on this site open here. */
export function WithLinks({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s<>"]+)/g).map((part, i) => {
        if (i % 2 === 0) return part;
        const tail = /[.,!?؟،)\]]+$/.exec(part)?.[0] ?? '';
        const url = part.slice(0, part.length - tail.length);
        const here = url.startsWith(`${location.origin}/app/`);
        const cls = 'underline decoration-current/50 underline-offset-2 hover:decoration-current';
        return (
          <span key={i} dir="ltr">
            {here ? <Link to={url.slice(location.origin.length)} className={cls}>{url}</Link> : <a href={url} target="_blank" rel="noopener noreferrer nofollow" className={cls}>{url}</a>}
            {tail}
          </span>
        );
      })}
    </>
  );
}

function Picture({ line, onOpen }: { line: Line; onOpen: (url: string) => void }) {
  const t = useCommunityText();
  const [url, setUrl] = useState(line.localImage ?? null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (line.localImage) return setUrl(line.localImage);
    if (!line.imageId) return;
    let on = true;
    setFailed(false);
    chatImage(line.groupId, line.imageId).then((u) => on && setUrl(u), () => on && setFailed(true));
    return () => {
      on = false;
    };
  }, [line.groupId, line.imageId, line.localImage, tries]);
  if (failed) {
    return (
      <button type="button" onClick={() => setTries(tries + 1)} className="mb-1 flex h-40 w-60 max-w-full flex-col items-center justify-center gap-2 rounded-xl bg-black/25 p-4 text-sm">
        <ImageOff className="h-6 w-6" /> {t.chat.pictureFailed}
      </button>
    );
  }
  if (!url) return <span className="mb-1 grid h-52 w-60 max-w-full place-items-center rounded-xl bg-black/25"><Spinner /></span>;
  return (
    <button type="button" onClick={() => onOpen(url)} className="mb-1 block overflow-hidden rounded-xl" aria-label={t.chat.photo}>
      <img src={url} alt={t.chat.photo} className="max-h-80 min-h-24 w-full max-w-xs object-cover" />
    </button>
  );
}

export function Bubble({ line, mine, first, meId, leader, pinned, members, canSend, marked, actions }: {
  line: Line; mine: boolean; /** First in a row from the same person. */ first: boolean; meId: string; leader: boolean; pinned: boolean; members: Member[]; canSend: boolean; marked: boolean; actions: BubbleActions;
}) {
  const t = useCommunityText();
  const { num, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const press = useRef<number | undefined>(undefined);
  const name = line.sender?.name ?? t.chat.deletedUser;
  const time = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(line.at));
  const others = members.filter((m) => m.id !== line.sender?.id);
  const readBy = others.filter((m) => m.lastReadSeq >= line.seq);
  const counts = new Map<string, number>();
  for (const r of line.reactions) counts.set(r.emoji, (counts.get(r.emoji) ?? 0) + 1);
  const myReaction = line.reactions.find((r) => r.userId === meId)?.emoji;
  const usable = !line.state && !line.deleted;
  const hold = { onPointerDown: (e: React.PointerEvent) => { if (usable && e.pointerType !== 'mouse') press.current = window.setTimeout(() => setOpen(true), 450); } };
  const release = () => window.clearTimeout(press.current);
  const state = line.state ?? (others.length && readBy.length === others.length ? 'read' : 'sent');
  const Tick = state === 'sending' ? Clock3 : state === 'read' ? CheckCheck : Check;

  return (
    <div data-seq={line.seq} data-testid="message" className={`group/msg flex gap-2 rounded-2xl transition-colors duration-700 ${mine ? 'flex-row-reverse' : ''} ${first ? 'mt-3' : 'mt-0.5'} ${marked ? 'bg-orange/20' : ''}`}>
      {!mine && <span className="w-8 shrink-0">{first && <PersonIcon person={line.sender} />}</span>}
      <div className={`flex min-w-0 max-w-[82%] flex-col sm:max-w-[70%] ${mine ? 'items-end' : 'items-start'}`}>
        <div
          {...hold}
          onPointerUp={release}
          onPointerMove={(e) => (Math.abs(e.movementX) + Math.abs(e.movementY) > 4 ? release() : undefined)}
          onPointerCancel={release}
          onContextMenu={(e) => { if (usable && (e.nativeEvent as PointerEvent).pointerType === 'touch') e.preventDefault(); }}
          className={`relative min-w-[5.5rem] max-w-full rounded-2xl px-3 py-1.5 ${mine ? 'border border-orange/30 bg-gradient-to-br from-orange/35 to-orange/15' : 'border border-white/[0.07] bg-white/[0.07]'} ${first ? (mine ? 'rounded-se-md' : 'rounded-ss-md') : ''}`}
        >
          {first && !mine && <p className="max-w-full truncate text-sm font-extrabold" style={{ color: line.sender ? colorOf(line.sender.id) : undefined }}><bdi>{name}</bdi></p>}
          {line.deleted ? (
            <p className="flex items-center gap-1.5 italic text-ink-muted"><Ban className="h-3.5 w-3.5" /> {t.chat.deleted}</p>
          ) : (
            <>
              {line.replyTo && (
                <button type="button" onClick={() => actions.jump(line.replyTo!.seq)} className="mb-1 block w-full rounded-lg border-s-4 bg-black/25 px-2.5 py-1.5 text-start text-sm" style={{ borderColor: line.replyTo.sender ? colorOf(line.replyTo.sender.id) : '#4D5573' }}>
                  <span className="block truncate font-extrabold"><bdi>{line.replyTo.sender ? (line.replyTo.sender.id === meId ? t.chat.you : line.replyTo.sender.name) : t.chat.deletedUser}</bdi></span>
                  <span dir="auto" className="line-clamp-2 break-words text-ink/75">{line.replyTo.deleted ? t.chat.deleted : line.replyTo.text || `📷 ${t.chat.photo}`}</span>
                </button>
              )}
              {(line.imageId || line.localImage) && <Picture line={line} onOpen={actions.view} />}
              {line.text && <p dir="auto" className="whitespace-pre-wrap break-words font-medium [overflow-wrap:anywhere]"><WithLinks text={line.text} /></p>}
            </>
          )}
          <p className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-ink/60">
            {line.edited && !line.deleted && <span>{t.chat.edited} ·</span>}
            <time dateTime={line.at}>{time}</time>
            {mine && !line.deleted && state !== 'failed' && <span role="img" aria-label={t.chat.status[state]}><Tick className={`h-3.5 w-3.5 ${state === 'read' ? 'text-cyan' : ''}`} /></span>}
          </p>
          {usable && (
            <button type="button" onClick={() => setOpen(true)} aria-label={t.menu.open} className="absolute end-1 top-1 grid h-7 w-7 place-items-center rounded-lg bg-deep/90 text-ink-muted opacity-0 transition hover:text-ink focus-visible:opacity-100 group-hover/msg:opacity-100 [@media(hover:none)]:hidden">
              <ChevronDown className="h-4 w-4" />
            </button>
          )}
        </div>
        {!!counts.size && (
          <div className="-mt-1.5 flex flex-wrap gap-1 px-2">
            {[...counts].map(([e, n]) => (
              <button key={e} type="button" aria-pressed={e === myReaction} aria-label={`${e} ${num(n)}`} onClick={() => actions.react(line, e === myReaction ? null : e)} className={`relative z-[1] flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm ${e === myReaction ? 'border-orange/70 bg-[#3a2413]' : 'border-white/15 bg-nebula'}`}>
                {e} {n > 1 && <span className="text-xs font-bold">{num(n)}</span>}
              </button>
            ))}
          </div>
        )}
        {line.state === 'failed' && (
          <p className="mt-1 flex items-center gap-3 text-sm font-bold text-magenta">
            {t.chat.failed}
            <button type="button" onClick={() => actions.retry(line)} className="flex items-center gap-1 underline"><RotateCcw className="h-3.5 w-3.5" /> {t.chat.retry}</button>
            <button type="button" onClick={() => actions.discard(line)} className="underline">{t.chat.discard}</button>
          </p>
        )}
      </div>
      {open && (
        <Dialog title={mine ? t.chat.you : name} onClose={() => setOpen(false)}>
          <p dir="auto" className="line-clamp-3 break-words rounded-xl bg-white/[0.05] px-3 py-2 text-ink-muted">{line.text || `📷 ${t.chat.photo}`}</p>
          <ReactionRow picked={myReaction} onPick={(e) => { setOpen(false); actions.react(line, e === myReaction ? null : e); }} />
          <div className="mt-3 grid gap-1">
            {canSend && <Item icon={<Reply className="h-5 w-5 rtl:-scale-x-100" />} onClick={() => { setOpen(false); actions.reply(line); }}>{t.menu.reply}</Item>}
            {line.text && <Item icon={<Copy className="h-5 w-5" />} onClick={() => { setOpen(false); actions.copy(line); }}>{t.menu.copy}</Item>}
            {mine && Date.now() - Date.parse(line.at) < EDIT_MS && <Item icon={<Pencil className="h-5 w-5" />} onClick={() => { setOpen(false); actions.edit(line); }}>{t.menu.edit}</Item>}
            {leader && <Item icon={pinned ? <PinOff className="h-5 w-5" /> : <Pin className="h-5 w-5" />} onClick={() => { setOpen(false); actions.pin(line, !pinned); }}>{pinned ? t.menu.unpin : t.menu.pin}</Item>}
            {(mine || leader) && <Item danger icon={<Trash2 className="h-5 w-5" />} onClick={() => { setOpen(false); actions.remove(line); }}>{t.menu.remove}</Item>}
          </div>
          {mine && (
            <div className="mt-4 border-t border-white/[0.07] pt-4">
              <p className="flex items-center gap-2 text-sm font-extrabold"><CheckCheck className="h-4 w-4 text-cyan" /> {t.menu.readBy}</p>
              {readBy.length ? (
                <ul className="mt-2 flex flex-wrap gap-2">{readBy.map((m) => <li key={m.id} className="flex items-center gap-2 rounded-full bg-white/[0.06] py-1 pe-3 ps-1 text-sm font-bold"><PersonIcon person={m} size={24} /> <span dir="auto">{m.name}</span></li>)}</ul>
              ) : (
                <p className="mt-1 text-sm text-ink-muted">{t.menu.nobody}</p>
              )}
            </div>
          )}
        </Dialog>
      )}
    </div>
  );
}

function ReactionRow({ picked, onPick }: { picked?: string; onPick: (e: string) => void }) {
  const t = useCommunityText();
  const [all, setAll] = useState(false);
  return (
    <div className="mt-3" role="group" aria-label={t.menu.react}>
      <div className="flex justify-between gap-1 rounded-2xl border border-white/10 bg-white/[0.04] p-1.5">
        {QUICK.map((e) => <button key={e} type="button" aria-pressed={picked === e} onClick={() => onPick(e)} className={`grid h-11 flex-1 place-items-center rounded-xl text-2xl transition hover:scale-110 ${picked === e ? 'bg-orange/25' : ''}`}>{e}</button>)}
        <button type="button" aria-expanded={all} aria-label={t.chat.emoji} onClick={() => setAll(!all)} className="grid h-11 flex-1 place-items-center rounded-xl text-xl font-black text-ink-muted hover:bg-white/10">+</button>
      </div>
      {all && <div className="mt-2 max-h-44 slim-scroll overflow-y-auto rounded-xl border border-white/10 p-2"><EmojiGrid picked={picked ?? ''} onPick={onPick} /></div>}
    </div>
  );
}

function Item({ icon, danger, onClick, children }: { icon: ReactNode; danger?: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-start font-bold hover:bg-white/[0.06] ${danger ? 'text-magenta' : ''}`}>{icon} {children}</button>;
}
