// One group's conversation.
import { ArrowLeft, ArrowRight, ChevronDown, Megaphone, Pin, Search, Users, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { communityApi, type ChatMessage } from '@/api/community';
import { live, LiveError } from '@/api/live';
import { useCommunityText } from '@/i18n/community';
import { useI18n } from '@/i18n/I18nProvider';
import { community, useChat, useGroups } from '@/lib/community';
import { LoadError } from '@/components/shop/common';
import { Empty, PageLoader, Spinner, useToast } from '@/components/ui/Feedback';
import { Bubble, type BubbleActions } from './Bubble';
import { Composer, type ComposerHandle } from './Composer';
import { GroupInfo, copyText } from './GroupInfo';
import { Dialog, GroupIcon, useChatError, useConfirm, useMembersText } from './parts';

/** Keeps an Arabic name in an English line (and the reverse) from reordering it. */
export const isolate = (s: string) => `\u2068${s}\u2069`;

export function useEventText() {
  const t = useCommunityText();
  return (m: ChatMessage, meId: string) => {
    const name = m.sender?.id === meId ? t.chat.you : (m.sender?.name ?? t.chat.deletedUser);
    return m.event ? t.events[m.event](isolate(name), isolate(m.text)) : '';
  };
}

const dayOf = (at: string) => new Date(at).toDateString();

export function Conversation({ groupId }: { groupId: string }) {
  const t = useCommunityText();
  const { dir, num, date } = useI18n();
  const members = useMembersText();
  const eventText = useEventText();
  const say = useChatError();
  const toast = useToast();
  const navigate = useNavigate();
  const { online } = useGroups();
  const chat = useChat(groupId);
  const { detail, lines, hasMore, status } = chat;
  const { ask, dialog } = useConfirm();
  const [info, setInfo] = useState(false);
  const [finding, setFinding] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [marked, setMarked] = useState<number | null>(null);
  const [atEnd, setAtEnd] = useState(true);
  const [missed, setMissed] = useState(false);
  const [olderBusy, setOlderBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const composer = useRef<ComposerHandle>(null);
  const content = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  /** Keeps the same messages in view when older ones are added above. */
  const keep = useRef<number | null>(null);
  const meId = live.me?.user.id ?? '';
  const Back = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const lastSeq = lines.filter((l) => !l.state).at(-1)?.seq ?? 0;

  // ── Read state ──
  /** Where the "new messages" line goes: what was unread on opening. */
  const [unread, setUnread] = useState<{ after: number; upTo: number } | null>(null);
  useEffect(() => {
    if (status === 'ready' && detail && !unread) setUnread({ after: detail.lastReadSeq, upTo: lastSeq });
  }, [status, detail, unread, lastSeq]);
  // Drawn once everything after the last read message is loaded, so it marks the real first one.
  const allLoaded = !!unread && (!hasMore || (lines[0]?.seq ?? 0) <= unread.after + 1);
  const firstUnread = allLoaded ? lines.find((l) => l.seq > unread.after && l.seq <= unread.upTo && l.kind === 'USER' && l.sender?.id !== meId)?.id : undefined;
  const sentRead = useRef(0);
  const markRead = useCallback(() => {
    const here = document.visibilityState === 'visible' && stick.current && status === 'ready';
    community.openGroup = here ? groupId : null;
    if (!here || !lastSeq || sentRead.current >= lastSeq) return;
    sentRead.current = lastSeq;
    community.setRead(groupId);
    communityApi.read(groupId, lastSeq).catch(() => {
      sentRead.current = 0;
    });
  }, [groupId, lastSeq, status]);
  useEffect(() => {
    markRead();
    document.addEventListener('visibilitychange', markRead);
    return () => document.removeEventListener('visibilitychange', markRead);
  }, [markRead, atEnd]);
  useEffect(() => () => void (community.openGroup = null), []);

  // ── Scrolling ──
  const toEnd = useCallback(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (keep.current !== null) {
      el.scrollTop = el.scrollHeight - keep.current;
      keep.current = null;
    } else if (stick.current) toEnd();
  }, [lines, status, toEnd]);
  // Pictures that finish loading, or the keyboard opening, change the height.
  useEffect(() => {
    if (!content.current || !scroller.current) return;
    const ro = new ResizeObserver(() => stick.current && toEnd());
    ro.observe(content.current);
    ro.observe(scroller.current);
    return () => ro.disconnect();
  }, [status, toEnd]);
  const lastLine = lines.at(-1);
  const seen = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (seen.current && lastLine && lastLine.id !== seen.current && !stick.current && lastLine.sender?.id !== meId) setMissed(true);
    seen.current = lastLine?.id;
  }, [lastLine, meId]);

  const loadOlder = async () => {
    if (olderBusy || !hasMore) return;
    setOlderBusy(true);
    try {
      const el = scroller.current;
      const grab = () => el && (keep.current = el.scrollHeight - el.scrollTop);
      grab();
      await chat.older();
    } catch {
      keep.current = null;
    } finally {
      setOlderBusy(false);
    }
  };
  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setAtEnd(stick.current);
    if (stick.current) setMissed(false);
    if (el.scrollTop < 150 && status === 'ready') void loadOlder();
  };

  const linesRef = useRef(lines);
  linesRef.current = lines;
  const jump = async (seq: number) => {
    setFinding(false);
    stick.current = false;
    // Load back to it, within reason.
    for (let i = 0; i < 25 && (linesRef.current[0]?.seq ?? 0) > seq; i++) {
      if (!(await chat.older().catch(() => false))) break;
      await new Promise((r) => setTimeout(r));
    }
    window.setTimeout(() => {
      const el = scroller.current?.querySelector(`[data-seq="${seq}"]`);
      if (!el) return;
      el.scrollIntoView({ block: 'center' });
      setMarked(seq);
      window.setTimeout(() => setMarked(null), 1600);
    }, 30);
  };

  const failed = (e: unknown) => toast(say(e));
  // The message itself says it was not sent; only a reason is worth adding.
  const notSent = (e: unknown) => !(e instanceof LiveError && e.code === 'NETWORK') && failed(e);
  const pin = (id: string | null) => void communityApi.pin(groupId, id).then(chat.loadDetail).catch(failed);
  const actions: BubbleActions = {
    reply: (m) => { setEditing(null); setReplyTo(m); },
    react: (m, emoji) => void communityApi.react(m.id, emoji).then((x) => chat.merge([x])).catch(failed),
    edit: (m) => { setReplyTo(null); setEditing(m); },
    copy: async (m) => { if (await copyText(m.text)) toast(t.toast.copied); },
    remove: async (m) => { if (await ask(t.menu.removeAsk, t.menu.remove)) await communityApi.deleteMessage(m.id).then((x) => chat.merge([x])).catch(failed); },
    pin: (m, on) => pin(on ? m.id : null),
    jump: (seq) => void jump(seq),
    view: setViewing,
    retry: (l) => void chat.retry(l).catch(notSent),
    discard: chat.discard,
  };

  const day = (at: string) => {
    const d = dayOf(at);
    if (d === new Date().toDateString()) return t.chat.today;
    if (d === new Date(Date.now() - 86_400_000).toDateString()) return t.chat.yesterday;
    return date(Date.parse(at));
  };

  if (status === 'gone') return <div className="p-6"><Empty icon={<Users />} title={t.gone.title} copy={t.gone.copy} action={<Link to="/app/community" className="btn-primary">{t.gone.button}</Link>} /></div>;
  if (status === 'failed') return <div className="p-6"><LoadError retry={chat.load} /></div>;
  if (status === 'loading' || !detail) return <PageLoader />;

  const leader = detail.role !== 'MEMBER';
  const canSend = leader || detail.sendPolicy === 'ALL';
  const onlineCount = detail.members.filter((m) => m.online).length;
  const iconBtn = 'grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-muted hover:bg-white/5 hover:text-ink';

  return (
    <div
      className="flex h-full flex-col"
      onDragOver={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
      onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); composer.current?.attach(e.dataTransfer.files[0]); } }}
    >
      <header className="flex items-center gap-1 border-b border-white/[0.07] bg-deep/80 px-2 py-2 backdrop-blur-xl sm:px-3">
        <Link to="/app/community" aria-label={t.chat.back} className={`${iconBtn} md:hidden`}><Back className="h-5 w-5" /></Link>
        <button type="button" onClick={() => setInfo(true)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-0.5 text-start hover:bg-white/[0.04]" aria-label={`${detail.name}: ${t.chat.info}`}>
          <GroupIcon group={detail} size={44} />
          <span className="min-w-0">
            <span className="block truncate font-extrabold"><bdi>{detail.name}</bdi></span>
            <span className={`block truncate text-sm ${chat.typing.length && online ? 'text-mint' : 'text-ink-muted'}`} aria-live="polite">
              {!online ? t.reconnecting : chat.typing.length ? t.chat.typing(chat.typing) : `${members(detail.memberCount)} · ${t.online(num(onlineCount))}`}
            </span>
          </span>
        </button>
        <button type="button" onClick={() => setFinding(true)} aria-label={t.chat.find} className={iconBtn}><Search className="h-5 w-5" /></button>
        <button type="button" onClick={() => setInfo(true)} aria-label={t.chat.info} className={iconBtn}><Users className="h-5 w-5" /></button>
      </header>

      {detail.pinned && (
        <div className="flex items-center gap-2 border-b border-white/[0.07] bg-orange/[0.08] px-3 py-1.5" data-testid="pinned">
          <Pin className="h-4 w-4 shrink-0 text-orange" />
          <button type="button" onClick={() => void jump(detail.pinned!.seq)} className="min-w-0 flex-1 text-start text-sm">
            <span className="block text-xs font-extrabold text-plasma">{t.chat.pinned}</span>
            <span dir="auto" className="block truncate">{detail.pinned.text || `📷 ${t.chat.photo}`}</span>
          </button>
          {leader && <button type="button" onClick={() => pin(null)} aria-label={t.chat.unpin} className="grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:text-ink"><X className="h-4 w-4" /></button>}
        </div>
      )}

      <div className="relative min-h-0 flex-1">
        <div ref={scroller} onScroll={onScroll} className="h-full slim-scroll overflow-y-auto overscroll-contain px-3 py-3 sm:px-5" data-testid="messages">
          <div ref={content}>
            {hasMore && <div className="grid h-10 place-items-center">{olderBusy ? <Spinner /> : <button type="button" onClick={() => void loadOlder()} className="text-sm font-bold text-cyan"><ChevronDown className="h-5 w-5 rotate-180" /></button>}</div>}
            {lines.map((l, i) => {
              const before = lines[i - 1];
              const newDay = !before || dayOf(before.at) !== dayOf(l.at);
              const first = newDay || before.kind === 'SYSTEM' || before.sender?.id !== l.sender?.id || l.id === firstUnread;
              return (
                <div key={l.clientId ?? l.id}>
                  {newDay && <p className="mx-auto my-3 w-fit rounded-full border border-white/10 bg-nebula px-3 py-1 text-xs font-bold text-ink-muted">{day(l.at)}</p>}
                  {l.id === firstUnread && <p className="my-3 flex items-center gap-3 text-xs font-extrabold text-orange before:h-px before:flex-1 before:bg-orange/40 after:h-px after:flex-1 after:bg-orange/40">{t.chat.newMessages}</p>}
                  {l.kind === 'SYSTEM' ? (
                    <p className="mx-auto my-2 w-fit max-w-[90%] break-words rounded-xl bg-white/[0.05] px-3 py-1 text-center text-sm text-ink-muted">{eventText(l, meId)}</p>
                  ) : (
                    <Bubble line={l} mine={l.sender?.id === meId} first={first} meId={meId} leader={leader} pinned={detail.pinned?.id === l.id} members={detail.members} canSend={canSend} marked={marked === l.seq} actions={actions} />
                  )}
                </div>
              );
            })}
            {!lines.some((l) => l.kind === 'USER') && <p className="mx-auto mt-8 max-w-sm text-center text-ink-muted">{t.chat.start}</p>}
          </div>
        </div>
        {!atEnd && (
          <button type="button" onClick={() => { stick.current = true; toEnd(); }} aria-label={t.chat.latest} className="absolute bottom-3 end-4 flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-nebula px-3 text-sm font-bold shadow-xl">
            {missed && <span className="text-orange">{t.chat.newMessages}</span>} <ChevronDown className="h-5 w-5" />
          </button>
        )}
      </div>

      {canSend ? (
        <Composer
          ref={composer}
          groupId={groupId}
          meId={meId}
          replyTo={replyTo}
          editing={editing}
          onCancel={() => { setReplyTo(null); setEditing(null); }}
          onSend={(m) => { stick.current = true; setUnread({ after: 0, upTo: 0 }); setReplyTo(null); chat.send(m).catch(notSent); }}
          onEdit={(m, text) => { setEditing(null); communityApi.edit(m.id, text).then((x) => chat.merge([x])).catch(failed); }}
        />
      ) : (
        <p className="flex items-center justify-center gap-2 border-t border-white/[0.07] px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-center text-sm text-ink-muted"><Megaphone className="h-4 w-4 shrink-0" /> {t.chat.adminsOnly}</p>
      )}

      {info && <GroupInfo group={detail} meId={meId} onClose={() => setInfo(false)} onChanged={(g) => chat.setDetail(g)} reload={chat.loadDetail} onLeft={() => navigate('/app/community', { replace: true })} />}
      {finding && <Finder groupId={groupId} onClose={() => setFinding(false)} onPick={(m) => void jump(m.seq)} />}
      {viewing && (
        <Dialog title={t.chat.photo} onClose={() => setViewing(null)}>
          <img src={viewing} alt={t.chat.photo} className="mx-auto max-h-[75dvh] rounded-xl object-contain" />
        </Dialog>
      )}
      {dialog}
    </div>
  );
}

function Finder({ groupId, onClose, onPick }: { groupId: string; onClose: () => void; onPick: (m: ChatMessage) => void }) {
  const t = useCommunityText();
  const { ago } = useI18n();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<ChatMessage[] | null>(null);
  const text = q.trim();
  useEffect(() => {
    setFound(null);
    if (text.length < 2) return;
    let on = true;
    const id = window.setTimeout(() => void communityApi.messages(groupId, { search: text, limit: 50 }).then((r) => on && setFound(r.items.reverse()), () => on && setFound([])), 300);
    return () => {
      on = false;
      window.clearTimeout(id);
    };
  }, [text, groupId]);
  return (
    <Dialog title={t.chat.find} onClose={onClose}>
      <input autoFocus type="search" dir="auto" value={q} maxLength={80} onChange={(e) => setQ(e.target.value)} placeholder={t.chat.find} aria-label={t.chat.find} className="field" />
      <div className="mt-3 min-h-40">
        {text.length < 2 ? (
          <p className="text-sm text-ink-muted">{t.chat.findHint}</p>
        ) : !found ? (
          <Spinner />
        ) : !found.length ? (
          <p className="text-sm text-ink-muted">{t.chat.noResults}</p>
        ) : (
          <ul className="space-y-1">
            {found.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => onPick(m)} className="w-full rounded-xl px-3 py-2 text-start hover:bg-white/[0.06]">
                  <span className="flex justify-between gap-3 text-xs text-ink-muted"><span className="truncate font-extrabold"><bdi>{m.sender?.name ?? t.chat.deletedUser}</bdi></span> <span className="shrink-0">{ago(Date.parse(m.at))}</span></span>
                  <span dir="auto" className="line-clamp-2 break-words">{m.text}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
