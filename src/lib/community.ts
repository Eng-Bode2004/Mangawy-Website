// The person's groups, kept up to date live: one connection for the whole site.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { communityApi, isGone, readEvents, type ChatEvent, type ChatMessage, type GroupDetail, type MyGroup } from '@/api/community';
import { live } from '@/api/live';
import { useLive } from '@/hooks/useLive';

const PAGE = 40;
/** Without a live connection, ask for news this often. */
const POLL_MS = 8000;
const myId = () => live.me?.user.id ?? '';

/** Newest conversation first. */
const sorted = (gs: MyGroup[]) => [...gs].sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));

/** What a live update does to the list of groups. null: the list must be loaded again. */
export function applyToGroups(groups: MyGroup[], e: ChatEvent, me: string, openGroup: string | null): MyGroup[] | null {
  if (e.type === 'arena') return groups;
  if (e.type === 'ready' || e.type === 'group') return null;
  if (e.type === 'removed') return groups.filter((g) => g.id !== e.groupId);
  const i = groups.findIndex((g) => g.id === e.groupId);
  if (i < 0) return e.type === 'message' ? null : groups;
  const g = { ...groups[i]! };
  if (e.type === 'message') {
    g.lastMessage = e.message;
    g.lastMessageAt = e.message.at;
    if (e.message.kind === 'USER' && e.message.sender?.id !== me && openGroup !== g.id) g.unread += 1;
  } else if (e.type === 'message-changed' && g.lastMessage?.id === e.message.id) g.lastMessage = e.message;
  else if (e.type === 'read' && e.userId === me) Object.assign(g, { lastReadSeq: e.seq, unread: 0 });
  else return groups;
  return sorted(groups.map((x, j) => (j === i ? g : x)));
}

class CommunityStore {
  groups: MyGroup[] | null = null;
  failed = false;
  online = false;
  /** The conversation on screen right now: its new messages are not "unread". */
  openGroup: string | null = null;
  private listeners = new Set<() => void>();
  private eventListeners = new Set<(e: ChatEvent) => void>();
  private stop: AbortController | null = null;
  private users = 0;
  private reloading: number | undefined;
  private wake: () => void = () => {};

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  onEvent(l: (e: ChatEvent) => void) {
    this.eventListeners.add(l);
    return () => void this.eventListeners.delete(l);
  }
  private emit() {
    for (const l of this.listeners) l();
  }
  private set(patch: Partial<Pick<CommunityStore, 'groups' | 'failed' | 'online'>>) {
    Object.assign(this, patch);
    this.version++;
    this.emit();
  }
  version = 0;

  load = async () => {
    const me = myId();
    try {
      const groups = await communityApi.groups();
      if (myId() === me) this.set({ groups: sorted(groups), failed: false });
    } catch {
      if (myId() === me) this.set({ failed: !this.groups });
    }
  };

  /** Several changes in a row: load once. */
  private loadSoon() {
    window.clearTimeout(this.reloading);
    this.reloading = window.setTimeout(this.load, 250);
  }

  private handle = (e: ChatEvent) => {
    if (e.type === 'ready') this.set({ online: true });
    this.tell(e);
  };

  private tell(e: ChatEvent) {
    const next = this.groups && applyToGroups(this.groups, e, myId(), this.openGroup);
    if (!next) this.loadSoon();
    else if (next !== this.groups) this.set({ groups: next });
    for (const l of [...this.eventListeners]) l(e);
  }

  /** Connected while anything on the page needs it. */
  connect() {
    if (++this.users === 1) void this.run((this.stop = new AbortController()).signal);
    return () => {
      if (--this.users) return;
      this.stop?.abort();
      this.wake();
      window.clearTimeout(this.reloading);
      this.set({ groups: null, failed: false, online: false });
    };
  }

  private async run(signal: AbortSignal) {
    let wait = 1000;
    const wakeUp = () => document.visibilityState === 'visible' && this.wake();
    document.addEventListener('visibilitychange', wakeUp);
    window.addEventListener('online', wakeUp);
    void this.load();
    // A network that holds the live connection back must not hold the messages back.
    const poll = window.setInterval(() => {
      if (!this.online && document.visibilityState === 'visible') this.tell({ type: 'ready' });
    }, POLL_MS);
    while (!signal.aborted) {
      const started = Date.now();
      await readEvents((e) => !signal.aborted && this.handle(e), signal).catch(() => undefined);
      if (signal.aborted) break;
      this.set({ online: false });
      wait = Date.now() - started > 30_000 ? 1000 : Math.min(wait * 2, 30_000);
      // A little random, so everyone doesn't return in the same second after a restart.
      await new Promise<void>((r) => {
        this.wake = r;
        window.setTimeout(r, wait * (0.7 + Math.random() * 0.6));
      });
    }
    window.clearInterval(poll);
    document.removeEventListener('visibilitychange', wakeUp);
    window.removeEventListener('online', wakeUp);
  }

  setRead(groupId: string) {
    if (this.groups?.some((g) => g.id === groupId && g.unread)) this.set({ groups: this.groups.map((g) => (g.id === groupId ? { ...g, unread: 0 } : g)) });
  }
}

export const community = new CommunityStore();

/** Keeps the live connection open for the signed-in account. */
export function useCommunityConnection() {
  const state = useLive();
  useEffect(() => (state.startsWith('in:') ? community.connect() : undefined), [state]);
}

export function useGroups() {
  useSyncExternalStore(community.subscribe, () => community.version);
  return { groups: community.groups, failed: community.failed, online: community.online };
}

/** Unread messages, without muted groups. */
export function useUnread() {
  const { groups } = useGroups();
  return groups?.reduce((n, g) => n + (g.muted ? 0 : g.unread), 0) ?? 0;
}

// ── One conversation ─────────────────────────────────────────────────────

/** A message on screen; `sending` and `failed` ones are not on the server yet. */
export type Line = ChatMessage & { state?: 'sending' | 'failed'; localImage?: string; file?: Blob };

/** Adds or replaces messages: by id, or by the id this device gave a message it sent. */
export function mergeLines(lines: Line[], incoming: Line[]): Line[] {
  const byId = new Map(lines.map((l) => [l.id, l]));
  for (const m of incoming) {
    const pending = m.clientId ? byId.get(m.clientId) : undefined;
    if (pending) byId.delete(m.clientId!);
    const localImage = pending?.localImage ?? byId.get(m.id)?.localImage;
    byId.set(m.id, localImage && m.imageId ? { ...m, localImage } : m);
  }
  return [...byId.values()].sort((a, b) => a.seq - b.seq);
}

export interface Outgoing {
  text: string;
  file?: Blob;
  replyTo?: ChatMessage | null;
}

export function useChat(groupId: string) {
  const [detail, setDetail] = useState<GroupDetail | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed' | 'gone'>('loading');
  const [typing, setTyping] = useState<Record<string, { name: string; until: number }>>({});
  const linesRef = useRef(lines);
  linesRef.current = lines;
  const loadingOlder = useRef<Promise<boolean> | null>(null);
  const alive = useRef(true);

  const chat = useMemo(() => {
    const merge = (ms: Line[]) => alive.current && setLines((ls) => mergeLines(ls, ms));
    const loadDetail = async () => {
      const d = await communityApi.detail(groupId);
      if (alive.current) setDetail(d);
    };
    const load = async () => {
      try {
        const [, page] = await Promise.all([loadDetail(), communityApi.messages(groupId, { limit: PAGE })]);
        if (!alive.current) return;
        const newest = linesRef.current.filter((l) => !l.state).at(-1)?.seq ?? 0;
        const gap = page.hasMore && newest < (page.items[0]?.seq ?? 0) - 1;
        // Away for longer than one page: start from the latest messages again.
        setLines((ls) => mergeLines(gap ? ls.filter((l) => l.state) : ls, page.items));
        if (gap || !newest) setHasMore(page.hasMore);
        setStatus('ready');
      } catch (e) {
        if (alive.current) setStatus((s) => (isGone(e) ? 'gone' : s === 'ready' ? s : 'failed'));
      }
    };
    const older = () =>
      (loadingOlder.current ??= (async () => {
        const first = linesRef.current.find((l) => !l.state)?.seq;
        if (!first) return false;
        const page = await communityApi.messages(groupId, { before: first, limit: PAGE });
        merge(page.items);
        if (alive.current) setHasMore(page.hasMore);
        return page.hasMore;
      })().finally(() => {
        loadingOlder.current = null;
      }));
    const deliver = async (line: Line) => {
      try {
        const imageId = line.file ? (line.imageId ?? (await communityApi.uploadImage(groupId, line.file))) : null;
        // Kept, so trying again does not upload the picture again.
        if (imageId) merge([{ ...line, clientId: null, imageId, state: 'sending' }]);
        merge([await communityApi.send(groupId, { text: line.text, imageId, replyTo: line.replyTo?.id ?? null, clientId: line.id })]);
      } catch (e) {
        if (alive.current) setLines((ls) => ls.map((l) => (l.id === line.id ? { ...l, state: 'failed' } : l)));
        throw e;
      }
    };
    return {
      merge,
      load,
      loadDetail,
      older,
      send: ({ text, file, replyTo }: Outgoing) => {
        const id = crypto.randomUUID();
        const me = live.me!;
        const line: Line = {
          id, groupId, seq: Number.MAX_SAFE_INTEGER, kind: 'USER', text, imageId: null, event: null, reactions: [], edited: false, deleted: false, clientId: null,
          sender: { id: me.user.id, username: me.user.username, name: me.profile?.displayName || me.user.username },
          replyTo: replyTo ? { id: replyTo.id, seq: replyTo.seq, sender: replyTo.sender, text: replyTo.text, image: !!replyTo.imageId, deleted: false } : null,
          at: new Date().toISOString(), state: 'sending', file, localImage: file && URL.createObjectURL(file),
        };
        setLines((ls) => [...ls, line]);
        return deliver(line);
      },
      retry: (line: Line) => {
        setLines((ls) => ls.map((l) => (l.id === line.id ? { ...l, state: 'sending' } : l)));
        return deliver(line);
      },
      discard: (line: Line) => setLines((ls) => ls.filter((l) => l.id !== line.id)),
    };
  }, [groupId]);

  useEffect(() => {
    alive.current = true;
    setDetail(null);
    setLines([]);
    setHasMore(false);
    setTyping({});
    setStatus('loading');
    linesRef.current = [];
    void chat.load();
    const off = community.onEvent((e) => {
      if (e.type === 'ready') return void chat.load();
      if (e.type === 'arena' || e.groupId !== groupId) return;
      if (e.type === 'message' || e.type === 'message-changed') {
        // A change to something further back than what is loaded is not needed.
        const first = linesRef.current.find((l) => !l.state)?.seq ?? 0;
        if (e.type === 'message' || e.message.seq >= first) chat.merge([e.message]);
        const from = e.message.sender?.id;
        if (from) setTyping(({ [from]: _, ...rest }) => rest);
      } else if (e.type === 'group') void chat.loadDetail().catch(() => undefined);
      else if (e.type === 'removed') setStatus('gone');
      else if (e.type === 'read') setDetail((d) => d && { ...d, members: d.members.map((m) => (m.id === e.userId ? { ...m, lastReadSeq: Math.max(m.lastReadSeq, e.seq) } : m)) });
      else if (e.type === 'typing') setTyping((t) => ({ ...t, [e.user.id]: { name: e.user.name, until: Date.now() + 5000 } }));
    });
    return () => {
      alive.current = false;
      off();
    };
  }, [chat, groupId]);

  // Someone who stopped typing.
  const typingNames = Object.values(typing).map((v) => v.name);
  useEffect(() => {
    if (!typingNames.length) return;
    const id = window.setInterval(() => setTyping((t) => Object.fromEntries(Object.entries(t).filter(([, v]) => v.until > Date.now()))), 1000);
    return () => window.clearInterval(id);
  }, [typingNames.length]);

  return { detail, setDetail, lines, hasMore, status, typing: typingNames, ...chat };
}

/** The website's address before it was shortened. Links already sent in chats still use it. */
const FORMER_SITE = 'https://mangawy-website-mangawy.cloud.thalmet.com';

/** The path of a link to this website, under its address now or before. null: another site. */
export function sitePath(url: string, origin = location.origin): string | null {
  const site = [origin, FORMER_SITE].find((s) => url.startsWith(`${s}/app/`));
  return site ? url.slice(site.length) : null;
}

export const inviteLink = (code: string) => `${location.origin}/app/community/join/${code}`;
