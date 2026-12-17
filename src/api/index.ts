import { MockApi } from './mock';

export * from './types';

/** The API the website talks to. Swap for an HTTP client once the backend exists. */
export const api = new MockApi({ storage: window.localStorage, latency: 220 });

// Another tab (e.g. the admin approving a shop) changed the data.
window.addEventListener('storage', (e) => {
  if (e.key === 'mangawy_db_v1' || e.key === 'mangawy_session') api.notifyExternalChange();
});
