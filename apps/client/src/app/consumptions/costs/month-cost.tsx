import type { Cost } from '@kijk/api/costs/types';

import { CostAddButton } from '@/app/consumptions/costs/add-button';
import { CostEntry } from '@/app/consumptions/costs/entry';
import { formatPeriod } from '@/app/consumptions/costs/helpers';

interface Props {
  /** The cost that covers the month. */
  cost?: Cost;
  /** The month as ISO date of its first day. */
  monthStart: string;
  resourceId: string;
}

/** Cost of a resource in a month: the bill of the month, a note on the longer one it belongs to, or a button to add one. */
export function MonthCost({ cost, monthStart, resourceId }: Props) {
  if (!cost) {
    return (
      <div className='flex items-center justify-between gap-4 py-2'>
        <p className='text-muted-foreground'>No cost for this month.</p>
        <CostAddButton defaults={{ firstMonth: monthStart, lastMonth: monthStart, resourceId }} />
      </div>
    );
  }

  return cost.firstMonth === cost.lastMonth ? (
    <CostEntry cost={cost} title='Cost' />
  ) : (
    <p className='text-muted-foreground py-2'>
      The cost of this month is included in the bill for {formatPeriod(cost)}. You find it in the year view.
    </p>
  );
}
