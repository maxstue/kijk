import type { Cost } from '@kijk/api/costs/types';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@kijk/ui/components/collapsible';
import { ChevronDown } from 'lucide-react';

import { MonthCost } from '@/app/consumptions/costs/month-cost';
import { LimitWarning } from '@/app/consumptions/limit-warning';
import { MonthEntries } from '@/app/consumptions/overview/month-entries';
import { ReadingsDialogButton } from '@/app/consumptions/readings/dialog-button';
import { ResourceIcon } from '@/shared/components/resource-icon';
import type { Consumption, ConsumptionStats } from '@/shared/types/domain';
import { formatCostUnitPrice } from '@/shared/utils/costs';
import { formatAverage, formatStringToCurrency } from '@/shared/utils/format';

interface Props {
  /** Date a new entry starts with. */
  entryDate: Date;
  /** The cost that covers the month. */
  cost?: Cost;
  /** Entries of the resource in the month. */
  entries: Consumption[];
  /** The month as ISO date of its first day. */
  monthStart: string;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  /** The same month of the previous year, e.g. "November 2025". */
  previousYearLabel: string;
  stats: ConsumptionStats;
}

/** A resource with its month total and the changes from the previous month and year; opens to its entries and cost. */
export function MonthResourceRow({
  cost,
  entries,
  entryDate,
  monthStart,
  onOpenChange,
  open,
  previousYearLabel,
  stats,
}: Props) {
  const { resource } = stats;
  const hasEntries = entries.length > 0;
  // The amount of a longer bill would be misleading for a single month.
  const monthCost = cost?.firstMonth === cost?.lastMonth ? cost : undefined;

  return (
    <Collapsible open={open} onOpenChange={onOpenChange}>
      <div className='flex items-center'>
        <CollapsibleTrigger className='group enabled:hover:bg-muted/50 focus-visible:ring-ring/50 flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-inset'>
          <ResourceIcon className='size-5 shrink-0' color={resource.color} name={resource.icon} />
          <span className='min-w-0 flex-1'>
            <span className='flex items-center gap-2'>
              <span className='truncate font-medium'>{resource.name}</span>
              <LimitWarning resourceId={resource.id} />
            </span>
            <span className='text-muted-foreground block text-xs'>{formatEntryCount(entries.length)}</span>
          </span>
          {hasEntries || monthCost ? (
            <span className='text-right tabular-nums'>
              <span className='block font-medium'>
                {hasEntries ? `${Number(stats.monthTotal).toLocaleString()} ${resource.unit}` : '–'}
              </span>
              {stats.dailyAverage == null ? null : (
                <span className='block text-xs' title='Average since the last entry before the month'>
                  {formatAverage(Number(stats.dailyAverage))} {resource.unit} per day
                </span>
              )}
              {monthCost ? (
                <span className='block text-xs'>
                  {[formatStringToCurrency(monthCost.amount), formatCostUnitPrice(monthCost)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              ) : null}
              {/* A month without a reading did not consume less, its consumption is unknown. */}
              {hasEntries ? (
                <>
                  <MonthDifference
                    label='previous month'
                    reference={stats.previousMonthTotal}
                    total={stats.monthTotal}
                  />
                  <MonthDifference
                    label={previousYearLabel}
                    reference={stats.previousYearMonthTotal}
                    total={stats.monthTotal}
                  />
                </>
              ) : null}
            </span>
          ) : null}
          <ChevronDown className='text-muted-foreground size-4 shrink-0 transition-transform group-data-panel-open:rotate-180' />
        </CollapsibleTrigger>
        <div className='pr-3 empty:hidden'>
          <ReadingsDialogButton initialDate={entryDate} resource={resource} />
        </div>
      </div>
      <CollapsibleContent className='bg-muted/20 border-t'>
        {hasEntries ? <MonthEntries entries={entries} /> : null}
        <div className='border-t py-1 pr-4 pl-4 first:border-t-0 sm:pl-12'>
          <MonthCost cost={cost} monthStart={monthStart} resourceId={resource.id} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function formatEntryCount(count: number) {
  if (count === 0) {
    return 'No entries this month';
  }
  return count === 1 ? '1 entry' : `${count} entries`;
}

interface MonthDifferenceProps {
  label: string;
  reference: number | string;
  total: number | string;
}

/** Difference to a compared month; without consumption in it, the difference would only repeat the total. */
function MonthDifference({ label, reference, total }: MonthDifferenceProps) {
  if (Number(reference) === 0) {
    return null;
  }

  return (
    <span className='text-muted-foreground block text-xs'>
      {(Number(total) - Number(reference)).toLocaleString(undefined, { signDisplay: 'exceptZero' })} vs. {label}
    </span>
  );
}
