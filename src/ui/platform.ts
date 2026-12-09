import { Platform } from 'react-native';

/**
 * The browser layout (fixed header, side-by-side panels). A browser build made with
 * EXPO_PUBLIC_PHONE_PREVIEW=1 lays pages out as the phone app does instead, for screenshots
 * of phone screens; the published web version never sets it.
 */
export const WEB_LAYOUT = Platform.OS === 'web' && process.env.EXPO_PUBLIC_PHONE_PREVIEW !== '1';
