import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { resetWelcome } from '@/lib/welcome';

/** Away this long, the app starts again from the welcome page (Neil, 2026-12-11: "an hour or so"). */
export const IDLE_RESTART_MS = 60 * 60_000;

/**
 * Sends the app back to the very beginning (the animated welcome) when it is opened again after
 * an hour or more in the background, or, in a browser, after the tab was hidden that long.
 */
export function IdleRestart() {
  const path = usePathname();
  const pathRef = useRef(path);
  pathRef.current = path;
  useEffect(() => {
    let leftAt: number | null = null;
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') {
        leftAt ??= Date.now();
        return;
      }
      const away = leftAt === null ? 0 : Date.now() - leftAt;
      leftAt = null;
      if (away < IDLE_RESTART_MS || pathRef.current.startsWith('/welcome')) return;
      resetWelcome();
      if (router.canDismiss()) router.dismissAll();
      router.replace('/welcome');
    });
    return () => sub.remove();
  }, []);
  return null;
}
