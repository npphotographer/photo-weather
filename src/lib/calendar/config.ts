import Constants from 'expo-constants';

/**
 * Google OAuth client ID (a public value, not a secret) from app.json → expo.extra.google.
 * Empty until the Google Cloud project is set up: the app then says sign-in isn't ready yet.
 */
export const GOOGLE_WEB_CLIENT_ID: string =
  ((Constants.expoConfig?.extra as { google?: { webClientId?: string } } | undefined)?.google?.webClientId ?? '').trim();
