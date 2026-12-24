// The Android app: the newest version published in the Admin Dashboard (App updates).
import { API, live } from './live';

export interface AppRelease {
  id: string;
  version: string;
  build: number;
  sizeBytes: number;
  notes: string | null;
  notesAr: string | null;
  publishedAt: string;
}

/** Always gives the newest APK, also when this page has been open for a while. */
export const APP_DOWNLOAD_URL = `${API}/app/download`;

export const appApi = {
  /** Asks like a phone without the app: every published version is newer than build 0. */
  newest: () => live.request<{ update: AppRelease | null }>('GET', '/app/update?build=0', undefined, { auth: false }).then((r) => r.update),
};
