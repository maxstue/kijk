import { useSyncExternalStore } from 'react';

import { getToday } from '@/shared/utils/days';

/** The user's current day. It moves on when they return to a tab that was left open overnight. */
export function useToday() {
  return useSyncExternalStore(subscribe, getToday, getToday);
}

function subscribe(onChange: () => void) {
  window.addEventListener('focus', onChange);
  document.addEventListener('visibilitychange', onChange);
  return () => {
    window.removeEventListener('focus', onChange);
    document.removeEventListener('visibilitychange', onChange);
  };
}
