import * as consumptionsOptions from '@kijk/api/consumptions/options';
import { Button } from '@kijk/ui/components/button';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ChevronsDownUpIcon, ChevronsUpDownIcon } from 'lucide-react';
import { useState } from 'react';

import { getMonthIndex, sumConsumption } from '@/app/consumptions/helpers';
import { MonthResourceRow } from '@/app/consumptions/month-resource-row';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Consumption } from '@/shared/types/domain';
import { formatMonthYear, getMonthNumber, type Months } from '@/shared/utils/months';

interface Props {
  consumptions: Consumption[];
  month: Months;
  /** Entries of the year before. */
  previousYear: Consumption[];
  /** Only shows this resource. */
  resourceId?: string;
  year: number;
}

/** Month view: one row per resource with its total, expandable to the readings of every meter. */
export function ConsumptionMonthView({ consumptions, month, previousYear, resourceId, year }: Props) {
  const spaceId = useSpaceId();
  const { data } = useSuspenseQuery(consumptionsOptions.statisticsQueryOptions(spaceId, year, month));
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set());
  const entriesByResource = Map.groupBy(consumptions, (item) => item.resource.id);
  const lastYearByResource = Map.groupBy(
    previousYear.filter((item) => getMonthIndex(item) === getMonthNumber(month) - 1),
    (item) => item.resource.id,
  );
  const lastYearLabel = formatMonthYear(year - 1, getMonthNumber(month));
  const expandableIds = [...entriesByResource.keys()];
  const allOpen = expandableIds.length > 0 && expandableIds.every((id) => openIds.has(id));
  const stats = data.stats
    .filter((item) => !resourceId || item.resource.id === resourceId)
    .toSorted((left, right) => left.resource.name.localeCompare(right.resource.name));

  return (
    <section aria-labelledby='monthly-overview-heading' className='space-y-4'>
      <div className='flex flex-wrap items-end justify-between gap-4'>
        <div className='space-y-1'>
          <h3 id='monthly-overview-heading' className='text-lg font-semibold tracking-tight'>
            Monthly overview
          </h3>
          <p className='text-muted-foreground text-sm'>Open a resource to see its meters and entries.</p>
        </div>
        <div className='flex gap-2'>
          <Button
            disabled={expandableIds.length === 0}
            variant='ghost'
            onClick={() => setOpenIds(new Set(allOpen ? [] : expandableIds))}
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
                entries={entriesByResource.get(item.resource.id) ?? []}
                lastYear={{
                  label: lastYearLabel,
                  total: sumConsumption(lastYearByResource.get(item.resource.id) ?? []),
                }}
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
