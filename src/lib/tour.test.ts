import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { live } from '@/api/live';
import { tourTexts } from '@/i18n/tour';
import { forgetTours, markTourSeen, syncTours, tourSeen } from './tour';

const EMAIL = 'fan@example.com';

/** Signs the server session in as EMAIL; returns the calls that remember a tour. */
function signIn(toursSeen: string[]) {
  vi.spyOn(live, 'signedIn', 'get').mockReturnValue(true);
  vi.spyOn(live, 'email', 'get').mockReturnValue(EMAIL);
  live.me = { preferences: { toursSeen } } as unknown as typeof live.me;
  return vi.spyOn(live, 'tourSeen').mockResolvedValue(undefined);
}

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});
afterEach(() => {
  forgetTours(EMAIL);
  live.me = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the welcome tours', () => {
  it('are remembered per account and per tour, and sent to the server', () => {
    const send = signIn([]);
    expect(tourSeen('fan', EMAIL)).toBe(false);
    markTourSeen('fan', EMAIL);
    expect(tourSeen('fan', EMAIL)).toBe(true);
    expect(tourSeen('shop', EMAIL)).toBe(false);
    expect(tourSeen('fan', 'someone@example.com')).toBe(false);
    expect(send.mock.calls).toEqual([['fan']]);
  });

  it('are not shown again on a new device', () => {
    signIn(['fan']);
    expect(tourSeen('fan', EMAIL)).toBe(true);
  });

  it('are kept here once the server said so', () => {
    signIn(['fan']);
    syncTours(EMAIL);
    live.me = null;
    expect(tourSeen('fan', EMAIL)).toBe(true);
  });

  it('start over for a new account with an old email', () => {
    signIn([]);
    markTourSeen('fan', EMAIL);
    forgetTours(EMAIL);
    expect(tourSeen('fan', EMAIL)).toBe(false);
  });

  it('close even when the browser blocks storage', () => {
    signIn([]);
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    markTourSeen('fan', EMAIL);
    expect(tourSeen('fan', EMAIL)).toBe(true);
  });

  it('are sent again when the server missed them, and only then', () => {
    const send = signIn([]);
    send.mockRejectedValueOnce(new Error('offline'));
    markTourSeen('fan', EMAIL);
    syncTours(EMAIL);
    expect(send).toHaveBeenCalledTimes(2);
    live.me = { preferences: { toursSeen: ['fan'] } } as unknown as typeof live.me;
    syncTours(EMAIL);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('survive damaged storage', () => {
    signIn([]);
    localStorage.setItem('mangawy_tours_seen', '{oops');
    expect(tourSeen('fan', EMAIL)).toBe(false);
  });
});

describe('the lines', () => {
  it('exist in both languages and use the name', () => {
    for (const kind of ['fan', 'shop'] as const) {
      expect(Object.keys(tourTexts.ar[kind])).toEqual(Object.keys(tourTexts.en[kind]));
      for (const x of [tourTexts.en, tourTexts.ar]) {
        const scenes = Object.values(x[kind]);
        for (const s of scenes) expect(s.title && s.say('Salma')).toBeTruthy();
        expect(scenes[0]!.say('Salma')).toContain('Salma');
      }
    }
  });
});
