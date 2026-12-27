import * as limitsOptions from '@kijk/api/limits/options';
import { useSuspenseQuery } from '@tanstack/react-query';

import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useWarningToasts } from '@/shared/hooks/use-warning-toasts';
import { toSingleLimits } from '@/shared/utils/limits';

/**
 * Shows a warning toast for every exceeded active limit and dismisses it once the limit is no longer exceeded. Renders
 * nothing.
 */
export function LimitWarnings() {
  const spaceId = useSpaceId();
  const {
    data: { items: data },
  } = useSuspenseQuery(limitsOptions.listQueryOptions(spaceId));
  const warnings = toSingleLimits(data).map((limit) => ({
    active: limit.active && limit.isExceeded,
    description: `${Number(limit.actualValue).toLocaleString()} of ${Number(limit.limit).toLocaleString()} ${limit.resource.unit} used${limit.room ? ` in ${limit.room}` : ''} this ${limit.period.toLowerCase()}.`,
    id: ['limit', spaceId, limit.id, limit.room].filter(Boolean).join('-'),
    title: `${[limit.name, limit.room].filter(Boolean).join(' · ')} has been reached`,
  }));

  useWarningToasts(warnings);
  return null;
}
