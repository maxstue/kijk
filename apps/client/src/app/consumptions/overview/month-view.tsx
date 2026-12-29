import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as costsOptions from '@kijk/api/costs/options';
import { useIsMobile } from '@kijk/core/hooks/use-mobile';
import { Button } from '@kijk/ui/components/button';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ChevronsDownUpIcon, ChevronsUpDownIcon } from 'lucide-react';
import { useState } from 'react';

import { formatMonth, getEntryDate } from '@/app/consumptions/helpers';
import { MonthResourceRow } from '@/app/consumptions/overview/month-resource-row';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Consumption } from '@/shared/types/domain';
import { findMonthCost } from '@/shared/utils/costs';
import { getMonthNumber, shiftMonth, toMonthStart, type Months } from '@/shared/utils/months';

interface Props {
  /** Entries of the month. */
  consumptions: Consumption[];
  month: Months;
  /** Only shows this resource. */
  resourceId?: string;
  year: number;
}

/** Month view: one row per resource with its total, expandable to the readings of every meter. */
export function ConsumptionMonthView({ consumptions, month, resourceId, year }: Props) {
  const isMobile = useIsMobile();
  const spaceId = useSpaceId();
  const { data } = useSuspenseQuery(consumptionsOptions.statisticsQueryOptions(spaceId, year, month));
  const { data: costs } = useSuspenseQuery(costsOptions.listQueryOptions(spaceId));
  const monthNumber = getMonthNumber(month);
  const entryDate = getEntryDate(year, month);
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set());
  const entriesByResource = Map.groupBy(consumptions, (item) => item.resource.id);
  const stats = data.stats
    .filter((item) => !resourceId || item.resource.id === resourceId)
    .toSorted((left, right) => left.resource.name.localeCompare(right.resource.name));
  const allOpen = stats.length > 0 && stats.every((item) => openIds.has(item.resource.id));

  function setOpen(id: string, open: boolean) {
    setOpenIds((ids) => {
      const next = new Set(ids);
      if (open) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  return (
    <section aria-label='Monthly overview' className='space-y-2'>
      <div className='flex justify-end'>
        <Button
          className='text-muted-foreground'
          disabled={stats.length === 0}
          size='sm'
          variant='ghost'
          onClick={() => setOpenIds(new Set(allOpen ? [] : stats.map((item) => item.resource.id)))}
        >
          {allOpen ? <ChevronsDownUpIcon /> : <ChevronsUpDownIcon />}
          {allOpen ? 'Collapse all' : 'Expand all'}
        </Button>
      </div>
      {stats.length === 0 ? (
        <p className='text-muted-foreground rounded-lg border border-dashed px-4 py-8 text-center text-sm'>
          No consumptions yet. Add your first reading to see it here.
        </p>
      ) : (
        <ul className='divide-y overflow-hidden rounded-lg border text-sm'>
          {stats.map((item) => (
            <li key={item.resource.id}>
              <MonthResourceRow
                cost={findMonthCost(costs, item.resource.id, year, monthNumber)}
                entryDate={entryDate}
                entries={entriesByResource.get(item.resource.id) ?? []}
                monthStart={toMonthStart(year, monthNumber)}
                previousMonthLabel={formatMonth(shiftMonth(year, monthNumber, -1).month, { short: isMobile })}
                previousYearLabel={formatMonth(monthNumber, { short: isMobile, year: year - 1 })}
                open={openIds.has(item.resource.id)}
                stats={item}
                onOpenChange={(open) => setOpen(item.resource.id, open)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
