import { DB_KEY, LocalAccounts, SESSION_KEY } from './local';

export * from './types';
export { shopApi } from './shops';

/** The signed-in person's profile and progress, kept in this browser. */
export const api = new LocalAccounts(window.localStorage);

// Another tab signed in or out, or changed the profile.
window.addEventListener('storage', (e) => {
  if (e.key === DB_KEY || e.key === SESSION_KEY) api.notifyExternalChange();
});
