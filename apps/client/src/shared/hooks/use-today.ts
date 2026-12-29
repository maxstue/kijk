import { useSyncExternalStore } from 'react';

import { getToday } from '@/shared/utils/days';

const minute = 60_000;

/** The user's current day. It moves on at midnight, or when they return to a tab whose timers were paused. */
export function useToday() {
  return useSyncExternalStore(subscribe, getToday, getToday);
}

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, minute);
  window.addEventListener('focus', onChange);
  document.addEventListener('visibilitychange', onChange);
  return () => {
    clearInterval(timer);
    window.removeEventListener('focus', onChange);
    document.removeEventListener('visibilitychange', onChange);
  };
}
