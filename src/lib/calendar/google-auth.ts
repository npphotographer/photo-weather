/**
 * Google sign-in in the phone app (native Google sign-in on Android, read-only calendar scopes).
 * The browser version is google-auth.web.ts.
 */
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import { GOOGLE_WEB_CLIENT_ID } from './config';
import { GOOGLE_SCOPES } from './google-api';

let configured = false;
function setup() {
  if (configured) return;
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID, scopes: GOOGLE_SCOPES });
  configured = true;
}

export const googleAuthReady = () => GOOGLE_WEB_CLIENT_ID.length > 0;

/** Opens Google's sign-in and consent screens. Returns the account's email, or null if cancelled. */
export async function googleConnect(): Promise<{ email: string | null } | null> {
  setup();
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  try {
    const r = await GoogleSignin.signIn();
    if (!isSuccessResponse(r)) return null;
    const missing = GOOGLE_SCOPES.filter((s) => !r.data.scopes.includes(s));
    if (missing.length) {
      const more = await GoogleSignin.addScopes({ scopes: missing });
      if (!more) return null;
    }
    return { email: r.data.user.email };
  } catch (e) {
    if (isErrorWithCode(e) && (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)) return null;
    throw e;
  }
}

/** A fresh access token without showing anything, or null if the user needs to connect again. */
export async function googleToken(_interactive: boolean, retry = false): Promise<string | null> {
  setup();
  if (!GoogleSignin.hasPreviousSignIn()) return null;
  const r = await GoogleSignin.signInSilently().catch(() => null);
  if (!r || r.type !== 'success') return null;
  const { accessToken } = await GoogleSignin.getTokens();
  if (retry) await GoogleSignin.clearCachedAccessToken(accessToken);
  return retry ? (await GoogleSignin.getTokens()).accessToken : accessToken;
}

/** Signs out and removes the app's access from the Google account. */
export async function googleDisconnect(): Promise<void> {
  setup();
  await GoogleSignin.revokeAccess().catch(() => {});
  await GoogleSignin.signOut().catch(() => {});
}
