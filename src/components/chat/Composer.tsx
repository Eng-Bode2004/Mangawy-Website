// Where a message is written: text, emoji, a picture, a reply or an edit.
import { ImagePlus, Pencil, Reply, Send, Smile, X } from 'lucide-react';
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { communityApi, type ChatMessage } from '@/api/community';
import { useCommunityText } from '@/i18n/community';
import type { Outgoing } from '@/lib/community';
import { Spinner, useToast } from '@/components/ui/Feedback';
import { preparePicture } from '@/lib/images';
import { EmojiGrid, useChatError } from './parts';

/** Unsent text per group, kept while the site is open. */
const drafts = new Map<string, string>();

export interface ComposerHandle {
  /** Puts a picture in the message being written (dropped on the conversation). */
  attach: (f?: File | null) => void;
}

export function Composer({ ref, groupId, meId, replyTo, editing, onCancel, onSend, onEdit }: {
  ref?: Ref<ComposerHandle>; groupId: string; meId: string; replyTo: ChatMessage | null; editing: ChatMessage | null; onCancel: () => void; onSend: (m: Outgoing) => void; onEdit: (m: ChatMessage, text: string) => void;
}) {
  const t = useCommunityText();
  const toast = useToast();
  const say = useChatError();
  const [text, setText] = useState(() => drafts.get(groupId) ?? '');
  const [picture, setPicture] = useState<{ blob: Blob; url: string } | null>(null);
  const [opening, setOpening] = useState(false);
  const [emoji, setEmoji] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const lastTyping = useRef(0);

  // Editing borrows the box; the unsent text comes back afterwards.
  useEffect(() => {
    setText(editing ? editing.text : (drafts.get(groupId) ?? ''));
    if (editing || replyTo) box.current?.focus();
  }, [editing, replyTo, groupId]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    // Its border is not part of scrollHeight.
    const height = el.scrollHeight + 2;
    el.style.height = `${Math.min(height, 160)}px`;
    el.style.overflowY = height > 160 ? 'auto' : 'hidden';
  }, [text]);

  const change = (v: string) => {
    setText(v);
    if (!editing) drafts.set(groupId, v);
    if (v.trim() && !editing && Date.now() - lastTyping.current > 3000) {
      lastTyping.current = Date.now();
      communityApi.typing(groupId).catch(() => undefined);
    }
  };
  const attach = async (f?: File | null) => {
    if (!f || editing) return;
    setOpening(true);
    try {
      const blob = await preparePicture(f);
      setPicture((p) => {
        if (p) URL.revokeObjectURL(p.url);
        return { blob, url: URL.createObjectURL(blob) };
      });
      box.current?.focus();
    } catch (e) {
      toast(say(e));
    } finally {
      setOpening(false);
    }
  };
  useImperativeHandle(ref, () => ({ attach: (f) => void attach(f) }));
  const dropPicture = () => {
    if (picture) URL.revokeObjectURL(picture.url);
    setPicture(null);
  };
  const submit = () => {
    const body = text.trim();
    if (editing) {
      if (body && body !== editing.text) onEdit(editing, body);
      else onCancel();
      return;
    }
    // The picture is still being opened: sending now would leave it out.
    if (opening || (!body && !picture)) return;
    onSend({ text: body, file: picture?.blob, replyTo });
    dropPicture();
    drafts.delete(groupId);
    setText('');
    setEmoji(false);
    lastTyping.current = 0;
  };
  const insert = (e: string) => {
    const el = box.current;
    const at = el?.selectionStart ?? text.length;
    change(text.slice(0, at) + e + text.slice(el?.selectionEnd ?? at));
    window.setTimeout(() => el?.setSelectionRange(at + e.length, at + e.length));
  };

  const about = editing ?? replyTo;
  const round = 'grid h-11 w-11 shrink-0 place-items-center rounded-full transition';
  return (
    <div className="border-t border-white/[0.07] bg-deep/80 px-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl sm:px-3">
      {about && (
        <div className="mb-2 flex items-center gap-3 rounded-xl border-s-4 border-orange bg-white/[0.05] px-3 py-2">
          {editing ? <Pencil className="h-4 w-4 shrink-0 text-orange" /> : <Reply className="h-4 w-4 shrink-0 text-orange rtl:-scale-x-100" />}
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-extrabold">{editing ? t.chat.editing : t.chat.replyingTo(about.sender?.id === meId ? t.chat.you : (about.sender?.name ?? t.chat.deletedUser))}</span>
            <span dir="auto" className="block truncate text-ink-muted">{about.text || `📷 ${t.chat.photo}`}</span>
          </span>
          <button type="button" onClick={onCancel} aria-label={t.form.cancel} className="grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:text-ink"><X className="h-4 w-4" /></button>
        </div>
      )}
      {picture && (
        <div className="relative mb-2 inline-block">
          <img src={picture.url} alt={t.chat.photo} className="max-h-40 rounded-xl" />
          <button type="button" onClick={dropPicture} aria-label={t.form.removePhoto} className="absolute end-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full bg-black/75"><X className="h-4 w-4" /></button>
        </div>
      )}
      {emoji && <div className="mb-2 max-h-48 slim-scroll overflow-y-auto rounded-2xl border border-white/10 bg-void/70 p-2"><EmojiGrid onPick={insert} /></div>}
      <form className="flex items-end gap-1" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <button type="button" onClick={() => setEmoji(!emoji)} aria-expanded={emoji} aria-label={t.chat.emoji} className={`${round} ${emoji ? 'text-orange' : 'text-ink-muted hover:text-ink'}`}><Smile className="h-6 w-6" /></button>
        {!editing && <button type="button" onClick={() => file.current?.click()} aria-label={t.chat.attach} disabled={opening} className={`${round} text-ink-muted hover:text-ink`}>{opening ? <Spinner /> : <ImagePlus className="h-6 w-6" />}</button>}
        <input ref={file} type="file" accept="image/*" hidden data-testid="chat-picture" onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = ''; }} />
        <textarea
          ref={box}
          rows={1}
          dir="auto"
          maxLength={4000}
          value={text}
          onChange={(e) => change(e.target.value)}
          onPaste={(e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); void attach(f); } }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && about) { e.stopPropagation(); onCancel(); }
            // On a phone, Enter starts a new line.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); submit(); }
          }}
          placeholder={picture ? t.chat.caption : t.chat.placeholder}
          aria-label={t.chat.placeholder}
          className="slim-scroll max-h-40 min-h-[2.75rem] flex-1 resize-none rounded-3xl border border-white/10 bg-void/60 px-4 py-2 text-base text-ink placeholder:text-ink-muted focus:border-cyan/60 focus:outline-none"
        />
        <button type="submit" disabled={opening || (!text.trim() && !picture)} aria-label={editing ? t.form.save : t.chat.send} className={`${round} bg-gradient-to-br from-plasma to-orange text-void disabled:opacity-40`}><Send className="h-5 w-5 rtl:-scale-x-100" /></button>
      </form>
    </div>
  );
}
