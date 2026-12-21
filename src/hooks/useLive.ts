import { useEffect, useSyncExternalStore } from 'react';
import { live } from '@/api/live';

/** Whether the Mangawy server knows who this is: 'loading', 'out', 'offline' (it did not answer) or `in:<account id>`. */
export function useLive() {
  useEffect(() => void live.restore(), []);
  return useSyncExternalStore(
    (l) => live.subscribe(l),
    () => (live.ready === undefined && !live.me ? 'loading' : live.me ? `in:${live.me.user.id}` : live.offline ? 'offline' : 'out'),
  );
}
