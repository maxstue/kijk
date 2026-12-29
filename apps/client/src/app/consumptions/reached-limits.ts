import type { ReachedLimit } from '@kijk/api/consumptions/types';
import { toast } from 'sonner';

import { formatLimitPeriod } from '@/shared/utils/limits';

/** The number of limits that are named; an import can reach many at once. */
const NAMED_LIMITS = 3;

const formatName = ({ name, room }: ReachedLimit) => [name, room].filter(Boolean).join(' · ');

/** Warns once about the limits that the saved entries made reached, also when they belong to an earlier period. */
export function notifyReachedLimits(limits: ReachedLimit[]) {
  const [first] = limits;
  if (!first) {
    return;
  }

  if (limits.length === 1) {
    toast.warning(`Limit reached: ${formatName(first)}`, {
      closeButton: true,
      description: `${Number(first.actualValue).toLocaleString()} of ${Number(first.limit).toLocaleString()} ${first.unit} used in ${formatLimitPeriod(first)}.`,
    });
    return;
  }

  const named = limits.slice(0, NAMED_LIMITS).map((limit) => `${formatName(limit)} in ${formatLimitPeriod(limit)}`);
  const others = limits.length - named.length;
  const more = others > 0 ? ` and ${others} more` : '';
  toast.warning(`${limits.length} limits reached`, {
    closeButton: true,
    description: `${named.join(', ')}${more}.`,
  });
}
