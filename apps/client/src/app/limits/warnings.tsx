import * as limitsOptions from '@kijk/api/limits/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { useQuery } from '@tanstack/react-query';

import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { useWarningToasts } from '@/shared/hooks/use-warning-toasts';
import { toSingleLimits } from '@/shared/utils/limits';

/**
 * Shows a warning toast when an entry or change makes an active limit reached, and dismisses it once the limit is no
 * longer reached. Has to stay mounted while entries are saved. Renders nothing.
 */
export function LimitWarnings() {
  const spaceId = useSpaceId();
  const canView = useSpacePermission(SpacePermissions.limits.view);
  const { data } = useQuery({ ...limitsOptions.listQueryOptions(spaceId), enabled: canView });
  const warnings = toSingleLimits(data?.items ?? []).map((limit) => ({
    active: limit.active && limit.isExceeded,
    description: `${Number(limit.actualValue).toLocaleString()} of ${Number(limit.limit).toLocaleString()} ${limit.resource.unit} used${limit.room ? ` in ${limit.room}` : ''} this ${limit.period.toLowerCase()}.`,
    id: ['limit', spaceId, limit.id, limit.room].filter(Boolean).join('-'),
    title: `${[limit.name, limit.room].filter(Boolean).join(' · ')} has been reached`,
  }));

  useWarningToasts(warnings);
  return null;
}
