// Community groups and their messages on the Mangawy server.
import { live, LiveError } from './live';

export type GroupRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type Visibility = 'PUBLIC' | 'PRIVATE';
export type SendPolicy = 'ALL' | 'ADMINS';

export interface Person {
  id: string;
  name: string;
  username: string;
}

/** What anyone who can see a group (Discover, an invite) knows about it. */
export interface GroupCard {
  id: string;
  name: string;
  description: string;
  emoji: string;
  photo: string | null;
  visibility: Visibility;
  memberCount: number;
  joined: boolean;
}

export interface MyGroup extends GroupCard {
  sendPolicy: SendPolicy;
  inviteCode: string;
  role: GroupRole;
  muted: boolean;
  lastReadSeq: number;
  lastMessageAt: string;
  unread: number;
  lastMessage: ChatMessage | null;
}

export interface Member extends Person {
  role: GroupRole;
  online: boolean;
  lastReadSeq: number;
}

export interface GroupDetail extends Omit<MyGroup, 'unread' | 'lastMessage'> {
  pinned: ChatMessage | null;
  members: Member[];
}

export interface ChatMessage {
  id: string;
  groupId: string;
  /** The message's number in its group. */
  seq: number;
  kind: 'USER' | 'SYSTEM';
  /** null: the account was deleted. */
  sender: Person | null;
  text: string;
  imageId: string | null;
  replyTo: { id: string; seq: number; sender: Person | null; text: string; image: boolean; deleted: boolean } | null;
  event: 'created' | 'joined' | 'left' | 'removed' | 'renamed' | 'made_public' | 'made_private' | 'pinned' | null;
  reactions: { userId: string; emoji: string }[];
  edited: boolean;
  deleted: boolean;
  clientId: string | null;
  at: string;
}

export type ChatEvent =
  | { type: 'ready' }
  | { type: 'message' | 'message-changed'; groupId: string; message: ChatMessage }
  | { type: 'group' | 'removed'; groupId: string }
  | { type: 'read'; groupId: string; userId: string; seq: number }
  | { type: 'typing'; groupId: string; user: Person }
  /** Something happened in one of the person's duels. */
  | { type: 'arena'; duelId: string | null; what: 'challenge' | 'accepted' | 'played' | 'finished' | 'declined' };

export interface GroupInput {
  name: string;
  description: string;
  emoji: string;
  visibility: Visibility;
  /** A picked picture; null takes the photo away. */
  photo?: Blob | null;
  sendPolicy?: SendPolicy;
}

const g = (id: string) => `/community/groups/${encodeURIComponent(id)}`;
const invite = (code: string) => `/community/invites/${encodeURIComponent(code)}`;

const body = async ({ photo, ...rest }: Partial<GroupInput>) => ({
  ...rest,
  ...(photo !== undefined && { photoId: photo && (await live.request<{ id: string }>('POST', '/community/photos', photo)).id }),
});

export const communityApi = {
  groups: async () => (await live.request<{ items: MyGroup[] }>('GET', '/community/groups')).items,
  discover: async (search: string) => (await live.request<{ items: GroupCard[] }>('GET', `/community/discover${search ? `?search=${encodeURIComponent(search)}` : ''}`)).items,
  create: async (v: GroupInput) => live.request<GroupDetail>('POST', '/community/groups', await body(v)),
  detail: (id: string) => live.request<GroupDetail>('GET', g(id)),
  update: async (id: string, v: Partial<GroupInput>) => live.request<GroupDetail>('PATCH', g(id), await body(v)),
  remove: (id: string) => live.request('DELETE', g(id)),
  join: (id: string) => live.request<GroupDetail>('POST', `${g(id)}/join`),
  leave: (id: string) => live.request('POST', `${g(id)}/leave`),
  mute: (id: string, muted: boolean) => live.request('POST', `${g(id)}/mute`, { muted }),
  read: (id: string, seq: number) => live.request('POST', `${g(id)}/read`, { seq }),
  typing: (id: string) => live.request('POST', `${g(id)}/typing`),

  invite: (code: string) => live.request<GroupCard>('GET', invite(code)),
  joinInvite: (code: string) => live.request<GroupDetail>('POST', `${invite(code)}/join`),
  resetInvite: (id: string) => live.request<{ inviteCode: string }>('POST', `${g(id)}/invite/reset`),

  setRole: (id: string, userId: string, role: GroupRole) => live.request('PUT', `${g(id)}/members/${userId}`, { role }),
  removeMember: (id: string, userId: string) => live.request('DELETE', `${g(id)}/members/${userId}`),
  removed: async (id: string) => (await live.request<{ items: Person[] }>('GET', `${g(id)}/removed`)).items,
  allowBack: (id: string, userId: string) => live.request('DELETE', `${g(id)}/removed/${userId}`),

  messages: (id: string, q: { before?: number; search?: string; limit?: number } = {}) => {
    const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
    return live.request<{ items: ChatMessage[]; hasMore: boolean }>('GET', `${g(id)}/messages?${p}`);
  },
  send: (id: string, m: { text: string; imageId?: string | null; replyTo?: string | null; clientId: string }) => live.request<ChatMessage>('POST', `${g(id)}/messages`, m),
  edit: (messageId: string, text: string) => live.request<ChatMessage>('PATCH', `/community/messages/${messageId}`, { text }),
  deleteMessage: (messageId: string) => live.request<ChatMessage>('DELETE', `/community/messages/${messageId}`),
  react: (messageId: string, emoji: string | null) => live.request<ChatMessage>('PUT', `/community/messages/${messageId}/reaction`, { emoji }),
  pin: (id: string, messageId: string | null) => live.request('POST', `${g(id)}/pin`, { messageId }),
  uploadImage: async (id: string, file: Blob) => (await live.request<{ id: string }>('POST', `${g(id)}/images`, file)).id,
};

// ── Pictures in a chat: only its members may load them, so not a plain address ──

const pictures = new Map<string, Promise<string>>();
const KEEP_PICTURES = 120;

export function chatImage(groupId: string, imageId: string): Promise<string> {
  const known = pictures.get(imageId);
  if (known) return known;
  const load = live
    .open(`${g(groupId)}/images/${imageId}`)
    .then((r) => r.blob())
    .then((b) => URL.createObjectURL(b));
  load.catch(() => pictures.delete(imageId));
  pictures.set(imageId, load);
  if (pictures.size > KEEP_PICTURES) {
    const [oldest, url] = pictures.entries().next().value!;
    pictures.delete(oldest);
    void url.then((u) => window.setTimeout(() => URL.revokeObjectURL(u), 60_000), () => undefined);
  }
  return load;
}

// ── Live updates ──

/** Splits server-sent text into events; `rest` is an unfinished one. */
export function parseEvents(buffer: string): { events: ChatEvent[]; rest: string } {
  const parts = buffer.split('\n\n');
  const rest = parts.pop()!;
  const events = parts.flatMap((p) => {
    const data = p.split('\n').filter((l) => l.startsWith('data: ')).map((l) => l.slice(6)).join('\n');
    if (!data) return [];
    try {
      return [JSON.parse(data) as ChatEvent];
    } catch {
      return [];
    }
  });
  return { events, rest };
}

/** The server sends something at least every 20 s; longer silence means the connection is dead. */
const SILENCE_MS = 50_000;

/** Reads live updates until the connection ends (it returns) or `signal` stops it. */
export async function readEvents(onEvent: (e: ChatEvent) => void, signal: AbortSignal) {
  const dead = new AbortController();
  const both = AbortSignal.any([signal, dead.signal]);
  let timer = window.setTimeout(() => dead.abort(), SILENCE_MS);
  try {
    const res = await live.open('/community/events', both);
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => dead.abort(), SILENCE_MS);
      const { events, rest } = parseEvents(buffer + decoder.decode(value, { stream: true }));
      buffer = rest;
      events.forEach(onEvent);
    }
  } finally {
    window.clearTimeout(timer);
  }
}

export const isGone = (e: unknown) => e instanceof LiveError && (e.status === 404 || e.status === 403);
