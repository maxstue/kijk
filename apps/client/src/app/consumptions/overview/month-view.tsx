import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as costsOptions from '@kijk/api/costs/options';
import { Button } from '@kijk/ui/components/button';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ChevronsDownUpIcon, ChevronsUpDownIcon } from 'lucide-react';
import { useState } from 'react';

import { findMonthCost } from '@/app/consumptions/costs/helpers';
import { MonthResourceRow } from '@/app/consumptions/overview/month-resource-row';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Consumption } from '@/shared/types/domain';
import { formatMonthYear, getMonthNumber, toMonthStart, type Months } from '@/shared/utils/months';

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
  const spaceId = useSpaceId();
  const { data } = useSuspenseQuery(consumptionsOptions.statisticsQueryOptions(spaceId, year, month));
  const { data: costs } = useSuspenseQuery(costsOptions.listQueryOptions(spaceId));
  const monthNumber = getMonthNumber(month);
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set());
  const entriesByResource = Map.groupBy(consumptions, (item) => item.resource.id);
  const stats = data.stats
    .filter((item) => !resourceId || item.resource.id === resourceId)
    .toSorted((left, right) => left.resource.name.localeCompare(right.resource.name));
  const allOpen = stats.length > 0 && stats.every((item) => openIds.has(item.resource.id));

  return (
    <section aria-labelledby='monthly-overview-heading' className='space-y-4'>
      <div className='flex flex-wrap items-end justify-between gap-4'>
        <div className='space-y-1'>
          <h3 id='monthly-overview-heading' className='text-lg font-semibold tracking-tight'>
            Monthly overview
          </h3>
          <p className='text-muted-foreground text-sm'>Open a resource to see its entries and cost.</p>
        </div>
        <div className='flex gap-2'>
          <Button
            disabled={stats.length === 0}
            variant='ghost'
            onClick={() => setOpenIds(new Set(allOpen ? [] : stats.map((item) => item.resource.id)))}
          >
            {allOpen ? <ChevronsDownUpIcon /> : <ChevronsUpDownIcon />}
            {allOpen ? 'Collapse all' : 'Expand all'}
          </Button>
        </div>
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
                entries={entriesByResource.get(item.resource.id) ?? []}
                monthStart={toMonthStart(year, monthNumber)}
                previousYearLabel={formatMonthYear(year - 1, monthNumber)}
                open={openIds.has(item.resource.id)}
                stats={item}
                onOpenChange={(open) =>
                  setOpenIds((ids) =>
                    open
                      ? new Set([...ids, item.resource.id])
                      : new Set([...ids].filter((id) => id !== item.resource.id)),
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
