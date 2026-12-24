import * as usersOptions from '@kijk/api/users/options';
import { browserStorage } from '@kijk/core/lib/browser-storage';
import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { z } from 'zod';

import { dashboardSections } from './constants';
import type { DashboardSection } from './types';

// Hidden sections per space. Storing the hidden ones keeps sections that are added later visible.
const hiddenSchema = z.record(z.string(), z.array(z.enum(dashboardSections)));
type HiddenSections = z.infer<typeof hiddenSchema>;

const storageKey = (userId?: string) => `dashboard-hidden:${userId}`;

function readHidden(userId?: string): HiddenSections {
  try {
    return browserStorage.getItem(storageKey(userId), hiddenSchema) ?? {};
  } catch {
    // Without a readable preference the dashboard shows its default.
    return {};
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

/** The user's choice of dashboard sections in a space, remembered in this browser and shared by its tabs. */
export function useVisibleSections(spaceId: string, available: readonly DashboardSection[]) {
  const { data } = useQuery(usersOptions.meQueryOptions());
  const userId = data?.user?.id;
  // A string, because snapshots are compared by identity.
  const stored = useSyncExternalStore(
    subscribe,
    () => readHidden(userId)[spaceId]?.join(',') ?? '',
    () => '',
  );
  const storedSections = stored.split(',');
  const hidden = dashboardSections.filter((section) => storedSections.includes(section));
  const chosen = available.filter((section) => !hidden.includes(section));
  // A choice can lose all its sections, e.g. when finances are switched off.
  const visible = chosen.length > 0 ? chosen : available;

  function save(next: DashboardSection[]) {
    try {
      browserStorage.setItem(storageKey(userId), { ...readHidden(userId), [spaceId]: next });
      // The browser only notifies the other tabs.
      window.dispatchEvent(new StorageEvent('storage'));
    } catch {
      // Without storage the dashboard keeps its default.
    }
  }

  function setVisible(section: DashboardSection, isVisible: boolean) {
    const nextVisible = isVisible ? [...visible, section] : visible.filter((entry) => entry !== section);
    // Sections that are currently unavailable keep their choice.
    save(
      dashboardSections.filter((entry) =>
        available.includes(entry) ? !nextVisible.includes(entry) : hidden.includes(entry),
      ),
    );
  }

  return { isDefault: hidden.length === 0, reset: () => save([]), setVisible, visible };
}
