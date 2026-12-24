import * as usersOptions from '@kijk/api/users/options';
import { browserStorage } from '@kijk/core/lib/browser-storage';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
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

/** The user's choice of dashboard sections in a space, remembered in this browser. */
export function useVisibleSections(spaceId: string, available: readonly DashboardSection[]) {
  const { data } = useQuery(usersOptions.meQueryOptions());
  const userId = data?.user?.id;
  const [hiddenBySpace, setHiddenBySpace] = useState(() => readHidden(userId));
  const hidden = hiddenBySpace[spaceId] ?? [];
  const chosen = available.filter((section) => !hidden.includes(section));
  // A choice can lose all its sections, e.g. when finances are switched off.
  const visible = chosen.length > 0 ? chosen : available;

  function save(next: DashboardSection[]) {
    // Read again, because another tab may have changed a different space.
    const updated = { ...readHidden(userId), [spaceId]: next };
    setHiddenBySpace(updated);
    try {
      browserStorage.setItem(storageKey(userId), updated);
    } catch {
      // Without storage the choice lasts until the page is left.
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
