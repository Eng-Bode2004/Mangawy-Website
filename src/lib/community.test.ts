import { describe, expect, test } from 'vitest';
import { parseEvents, type ChatMessage, type MyGroup } from '@/api/community';
import { applyToGroups, mergeLines, sitePath, type Line } from './community';

const person = (id: string) => ({ id, name: id, username: id });
const message = (over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: 'm1', groupId: 'g1', seq: 1, kind: 'USER', sender: person('mona'), text: 'hi', imageId: null, replyTo: null, event: null, reactions: [], edited: false, deleted: false, clientId: null, at: '2026-12-22T10:00:00.000Z', ...over,
});
const group = (over: Partial<MyGroup> = {}): MyGroup => ({
  id: 'g1', name: 'G', description: '', emoji: '🔥', photo: null, visibility: 'PUBLIC', memberCount: 2, joined: true, sendPolicy: 'ALL', inviteCode: 'c', role: 'MEMBER', muted: false, lastReadSeq: 0, lastMessageAt: '2026-12-22T09:00:00.000Z', unread: 0, lastMessage: null, ...over,
});

describe('live updates text', () => {
  test('events split across chunks, and beats, are handled', () => {
    const a = parseEvents('data: {"type":"ready"}\n\n: beat\n\ndata: {"type":"gro');
    expect(a.events).toEqual([{ type: 'ready' }]);
    expect(parseEvents(`${a.rest}up","groupId":"g1"}\n\n`)).toEqual({ events: [{ type: 'group', groupId: 'g1' }], rest: '' });
    expect(parseEvents('data: broken\n\n').events).toEqual([]);
  });
});

describe('the list of groups', () => {
  const later = group({ id: 'g2', lastMessageAt: '2026-12-22T09:30:00.000Z' });
  test('a new message counts as unread and moves its group up', () => {
    const next = applyToGroups([later, group()], { type: 'message', groupId: 'g1', message: message() }, 'me', null)!;
    expect(next.map((g) => [g.id, g.unread])).toEqual([['g1', 1], ['g2', 0]]);
  });
  test('not my own, nor in the open conversation, nor a system line', () => {
    const unread = (m: Partial<ChatMessage>, open: string | null) => applyToGroups([group()], { type: 'message', groupId: 'g1', message: message(m) }, 'me', open)![0]!.unread;
    expect(unread({ sender: person('me') }, null)).toBe(0);
    expect(unread({}, 'g1')).toBe(0);
    expect(unread({ kind: 'SYSTEM', event: 'joined' }, null)).toBe(0);
  });
  test('read on another device, removed, and unknown groups', () => {
    expect(applyToGroups([group({ unread: 4 })], { type: 'read', groupId: 'g1', userId: 'me', seq: 9 }, 'me', null)![0]!.unread).toBe(0);
    expect(applyToGroups([group({ unread: 4 })], { type: 'read', groupId: 'g1', userId: 'mona', seq: 9 }, 'me', null)![0]!.unread).toBe(4);
    expect(applyToGroups([group()], { type: 'removed', groupId: 'g1' }, 'me', null)).toEqual([]);
    expect(applyToGroups([group()], { type: 'message', groupId: 'new', message: message() }, 'me', null)).toBeNull();
  });

  test('leaves the groups alone when the news is about a duel', () => {
    const before = [group()];
    expect(applyToGroups(before, { type: 'arena', duelId: 'd1', what: 'played' }, 'me', null)).toBe(before);
  });
});

describe('messages on screen', () => {
  const pending: Line = { ...message({ id: 'c1', seq: Number.MAX_SAFE_INTEGER, sender: person('me') }), state: 'sending', localImage: 'blob:x' };
  test('the sent message takes the place of the pending one, whichever answer comes first', () => {
    const sent = message({ id: 's1', seq: 5, clientId: 'c1', imageId: 'i1' });
    const once = mergeLines([message(), pending], [sent]);
    expect(once.map((l) => [l.id, l.state, l.localImage])).toEqual([['m1', undefined, undefined], ['s1', undefined, 'blob:x']]);
    expect(mergeLines(once, [sent])).toHaveLength(2);
  });
  test('in order, pending ones last', () => {
    expect(mergeLines([pending], [message({ id: 'b', seq: 3 }), message({ id: 'a', seq: 2 })]).map((l) => l.id)).toEqual(['a', 'b', 'c1']);
  });
});

describe('links to this website', () => {
  const site = 'https://mangawy.cloud.thalmet.com';
  test('open here under the address now and the one before', () => {
    expect(sitePath(`${site}/app/community/join/abcdefgh`, site)).toBe('/app/community/join/abcdefgh');
    expect(sitePath('https://mangawy-website-mangawy.cloud.thalmet.com/app/arena/duel/1', site)).toBe('/app/arena/duel/1');
  });
  test('other sites do not', () => {
    expect(sitePath(`${site}.example.com/app/community/join/abcdefgh`, site)).toBeNull();
    expect(sitePath('https://example.com/app/', site)).toBeNull();
  });
});
