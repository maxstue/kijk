import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@kijk/ui/components/collapsible';
import { ChevronDown } from 'lucide-react';

import { LimitWarning } from '@/app/consumptions/limit-warning';
import { MonthEntries } from '@/app/consumptions/overview/month-entries';
import { ResourceIcon } from '@/shared/components/resource-icon';
import type { Consumption, ConsumptionStats } from '@/shared/types/domain';

interface Props {
  /** Entries of the resource in the month; without any the row cannot be opened. */
  entries: Consumption[];
  onOpenChange: (open: boolean) => void;
  open: boolean;
  /** The same month of the previous year, e.g. "November 2025". */
  previousYearLabel: string;
  stats: ConsumptionStats;
}

/** A resource with its month total and the changes from the previous month and year; opens to its entries. */
export function MonthResourceRow({ entries, onOpenChange, open, previousYearLabel, stats }: Props) {
  const { resource } = stats;
  const hasEntries = entries.length > 0;

  return (
    <Collapsible disabled={!hasEntries} open={open && hasEntries} onOpenChange={onOpenChange}>
      <CollapsibleTrigger className='group enabled:hover:bg-muted/50 focus-visible:ring-ring/50 flex w-full items-center gap-3 px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-inset'>
        <ResourceIcon className='size-5 shrink-0' color={resource.color} name={resource.icon} />
        <span className='min-w-0 flex-1'>
          <span className='flex items-center gap-2'>
            <span className='truncate font-medium'>{resource.name}</span>
            <LimitWarning resourceId={resource.id} />
          </span>
          <span className='text-muted-foreground block text-xs'>
            {hasEntries ? `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}` : 'No entries this month'}
          </span>
        </span>
        {hasEntries ? (
          <span className='text-right tabular-nums'>
            <span className='block font-medium'>
              {Number(stats.monthTotal).toLocaleString()} {resource.unit}
            </span>
            <MonthDifference label='previous month' reference={stats.previousMonthTotal} total={stats.monthTotal} />
            <MonthDifference
              label={previousYearLabel}
              reference={stats.previousYearMonthTotal}
              total={stats.monthTotal}
            />
          </span>
        ) : null}
        <ChevronDown
          className={`text-muted-foreground size-4 shrink-0 transition-transform group-data-panel-open:rotate-180 ${hasEntries ? '' : 'invisible'}`}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className='bg-muted/20 border-t'>
        <MonthEntries entries={entries} />
      </CollapsibleContent>
    </Collapsible>
  );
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
