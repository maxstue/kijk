import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as costsOptions from '@kijk/api/costs/options';
import type { Cost } from '@kijk/api/costs/types';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@kijk/ui/components/table';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';

import { YearCostRows } from '@/app/consumptions/costs/year-cost-rows';
import { YearCosts } from '@/app/consumptions/costs/year-costs';
import { getEntryDate } from '@/app/consumptions/helpers';
import { ReadingsDialogButton } from '@/app/consumptions/readings/dialog-button';
import { ResourceIcon } from '@/shared/components/resource-icon';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Consumption } from '@/shared/types/domain';
import { getMonthFromIndex } from '@/shared/utils/months';

import { createYearTable } from './year-table';

const monthFormatter = new Intl.DateTimeFormat(undefined, { month: 'long' });
const monthLabels = Array.from({ length: 12 }, (_, index) => monthFormatter.format(new Date(2000, index)));
const changeFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero',
  style: 'percent',
});

interface Props {
  /** Entries of the year, optionally of a single resource. */
  consumptions: Consumption[];
  /** Only shows this resource. */
  resourceId?: string;
  year: number;
}

/** Year view: consumption per month and resource, and the costs of the year. */
export function ConsumptionYearView({ consumptions, resourceId, year }: Props) {
  const spaceId = useSpaceId();
  const { data: costs } = useSuspenseQuery(costsOptions.listQueryOptions(spaceId));

  return (
    <div className='space-y-8'>
      <YearTable consumptions={consumptions} costs={costs} year={year} />
      <YearCosts costs={costs} resourceId={resourceId} year={year} />
    </div>
  );
}

interface YearTableProps extends Pick<Props, 'consumptions' | 'year'> {
  costs: Cost[];
}

/** Consumption per month and resource, or per meter when only one resource is shown. */
function YearTable({ consumptions, costs, year }: YearTableProps) {
  const spaceId = useSpaceId();
  const { data: previousYear } = useSuspenseQuery(consumptionsOptions.listQueryOptions(spaceId, year - 1));
  const { byMeter, columns } = createYearTable(consumptions, previousYear);

  const entryDate = getEntryDate(year, 'december');

  return (
    <section aria-labelledby='year-overview-heading' className='space-y-4'>
      <div className='space-y-1'>
        <h3 id='year-overview-heading' className='text-lg font-semibold tracking-tight'>
          Annual overview
        </h3>
        <p className='text-muted-foreground text-sm'>Open a month to see its entries.</p>
      </div>
      {columns.length === 0 ? (
        <p className='text-muted-foreground rounded-lg border border-dashed px-4 py-8 text-center text-sm'>
          No consumptions in {year}.
        </p>
      ) : (
        <div className='overflow-hidden rounded-lg border'>
          <Table aria-labelledby='year-overview-heading' className='tabular-nums'>
            <TableHeader>
              <TableRow>
                <TableHead className='bg-background sticky left-0 bg-clip-padding px-4' scope='col'>
                  Month
                </TableHead>
                {columns.map(({ id, label, resource }) => (
                  <TableHead key={id} className='px-4 py-2 text-right' scope='col'>
                    <span className='flex items-center justify-end gap-2'>
                      {/* The total stands for the resource when the columns are its meters. */}
                      {id === resource.id ? <ReadingsDialogButton initialDate={entryDate} resource={resource} /> : null}
                      {byMeter ? null : (
                        <ResourceIcon className='size-4 shrink-0' color={resource.color} name={resource.icon} />
                      )}
                      {label}
                    </span>
                    <span className='text-muted-foreground text-xs font-normal'>{resource.unit}</span>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {monthLabels.map((label, index) => (
                <TableRow key={label} className='group hover:bg-muted'>
                  <TableHead
                    className='bg-background group-hover:bg-muted sticky left-0 bg-clip-padding p-0 font-normal transition-colors'
                    scope='row'
                  >
                    <Link
                      className='focus-visible:ring-ring/50 flex h-10 items-center justify-between gap-2 px-4 outline-none focus-visible:ring-3 focus-visible:ring-inset'
                      params={{ spaceId }}
                      search={(previous) => ({ ...previous, month: getMonthFromIndex(index), view: 'month', year })}
                      to='/$spaceId/consumptions'
                    >
                      {label}
                      <ChevronRight className='text-muted-foreground size-4 shrink-0' />
                    </Link>
                  </TableHead>
                  {columns.map(({ id, months }) => (
                    <TableCell key={id} className='px-4 text-right'>
                      {months[index]?.toLocaleString() ?? <span className='text-muted-foreground'>–</span>}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
            <TableFooter className='bg-muted'>
              <TableRow className='border-0'>
                <TableHead className='bg-muted sticky left-0 bg-clip-padding px-4' scope='row'>
                  Total
                </TableHead>
                {columns.map(({ id, total }) => (
                  <TableCell key={id} className='px-4 text-right'>
                    {total.toLocaleString()}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableHead className='bg-muted sticky left-0 bg-clip-padding px-4 font-normal' scope='row'>
                  vs. {year - 1}
                </TableHead>
                {columns.map(({ change, id }) => (
                  <TableCell key={id} className='px-4 text-right font-normal'>
                    {change === undefined ? '–' : changeFormatter.format(change)}
                  </TableCell>
                ))}
              </TableRow>
              <YearCostRows columnIds={columns.map(({ id }) => id)} costs={costs} year={year} />
            </TableFooter>
          </Table>
        </div>
      )}
      {columns.some(({ change }) => change !== undefined) ? (
        <p className='text-muted-foreground text-xs'>
          The change from {year - 1} only covers the months that both years have reached.
        </p>
      ) : null}
    </section>
  );
}
