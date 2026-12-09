/**
 * Google sign-in in the browser, with Google Identity Services (token model). The token lasts
 * an hour; after that the list shows the last copy until the user taps Refresh, because
 * browsers only allow Google's pop-up after a tap.
 */
import { GOOGLE_WEB_CLIENT_ID } from './config';
import { GOOGLE_SCOPES } from './google-api';

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}
interface TokenClient {
  requestAccessToken(o?: { prompt?: string }): void;
}
interface Gis {
  accounts: {
    oauth2: {
      initTokenClient(o: {
        client_id: string;
        scope: string;
        callback: (r: TokenResponse) => void;
        error_callback?: (e: { type: string }) => void;
      }): TokenClient;
      revoke(token: string, done?: () => void): void;
    };
  };
}

const KEY = 'pw.google.token.v1';
let loading: Promise<Gis> | null = null;

function loadGis(): Promise<Gis> {
  const w = window as unknown as { google?: Gis };
  if (w.google?.accounts?.oauth2) return Promise.resolve(w.google);
  loading ??= new Promise<Gis>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (w.google ? resolve(w.google) : reject(new Error('Google sign-in did not load')));
    s.onerror = () => {
      loading = null;
      reject(new Error('Google sign-in did not load'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

function saved(): string | null {
  try {
    const j = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { token: string; until: number } | null;
    return j && j.until > Date.now() + 60_000 ? j.token : null;
  } catch {
    return null;
  }
}

async function request(prompt: string): Promise<string | null> {
  const gis = await loadGis();
  return new Promise((resolve, reject) => {
    const client = gis.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_WEB_CLIENT_ID,
      scope: GOOGLE_SCOPES.join(' '),
      callback: (r) => {
        if (!r.access_token) return r.error === 'access_denied' ? resolve(null) : reject(new Error(r.error ?? 'Google sign-in failed'));
        localStorage.setItem(KEY, JSON.stringify({ token: r.access_token, until: Date.now() + (r.expires_in ?? 3600) * 1000 }));
        resolve(r.access_token);
      },
      error_callback: (e) => (e.type === 'popup_closed' ? resolve(null) : reject(new Error(`Google sign-in failed (${e.type})`))),
    });
    client.requestAccessToken({ prompt });
  });
}

export const googleAuthReady = () => GOOGLE_WEB_CLIENT_ID.length > 0;

export async function googleConnect(): Promise<{ email: string | null } | null> {
  const token = await request('consent');
  return token ? { email: null } : null;
}

/** The saved token, or (after a tap) a new one from Google's pop-up. */
export async function googleToken(interactive: boolean, retry = false): Promise<string | null> {
  if (retry) localStorage.removeItem(KEY);
  const s = saved();
  if (s) return s;
  return interactive ? request('') : null;
}

export async function googleDisconnect(): Promise<void> {
  const s = saved();
  localStorage.removeItem(KEY);
  if (s) {
    const gis = await loadGis().catch(() => null);
    gis?.accounts.oauth2.revoke(s);
  }
}
