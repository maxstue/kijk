import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as costsOptions from '@kijk/api/costs/options';
import type { Cost } from '@kijk/api/costs/types';
import * as limitsOptions from '@kijk/api/limits/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@kijk/ui/components/table';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronRight, PlusIcon, TriangleAlert } from 'lucide-react';
import { useState } from 'react';

import { YearCostRows } from '@/app/consumptions/costs/year-cost-rows';
import { YearCosts } from '@/app/consumptions/costs/year-costs';
import { getEntryDate, isFutureMonth } from '@/app/consumptions/helpers';
import { ReadingsButton } from '@/app/consumptions/readings/button';
import { ReadingsDialog } from '@/app/consumptions/readings/dialog';
import { ResourceIcon } from '@/shared/components/resource-icon';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import type { Consumption } from '@/shared/types/domain';
import { formatChange } from '@/shared/utils/format';
import { toSingleLimits } from '@/shared/utils/limits';
import type { Months } from '@/shared/utils/months';
import { getMonthFromIndex } from '@/shared/utils/months';

import { YearCell } from './year-cell';
import type { YearColumn } from './year-table';
import { createYearTable, findReachedLimits, isTotal } from './year-table';

const monthFormatter = new Intl.DateTimeFormat(undefined, { month: 'long' });
const monthLabels = Array.from({ length: 12 }, (_, index) => monthFormatter.format(new Date(2000, index)));

interface Props {
  /** Entries of the year, optionally of a single resource. */
  consumptions: Consumption[];
  /** Hides the single meters when only one resource is shown. */
  onlyTotals?: boolean;
  /** Only shows this resource. */
  resourceId?: string;
  year: number;
}

/** Year view: consumption per month and resource, and the costs of the year. */
export function ConsumptionYearView({ consumptions, onlyTotals, resourceId, year }: Props) {
  const spaceId = useSpaceId();
  const { data: costs } = useSuspenseQuery(costsOptions.listQueryOptions(spaceId));

  return (
    <div className='space-y-8'>
      <YearTable consumptions={consumptions} costs={costs} onlyTotals={onlyTotals} year={year} />
      <YearCosts costs={costs} resourceId={resourceId} year={year} />
    </div>
  );
}

interface YearTableProps extends Pick<Props, 'consumptions' | 'onlyTotals' | 'year'> {
  costs: Cost[];
}

/** What the readings dialog of the table records. */
interface ReadingsTarget {
  /** Cell the dialog was opened from. */
  cell: Element | null;
  date: Date;
  meterId?: string;
  resource: Consumption['resource'];
}

/** Consumption per month and resource, or per meter and room when only one resource is shown. */
function YearTable({ consumptions, costs, onlyTotals, year }: YearTableProps) {
  const spaceId = useSpaceId();
  const { data: previousYear } = useSuspenseQuery(consumptionsOptions.listQueryOptions(spaceId, year - 1));
  const {
    data: { items },
  } = useSuspenseQuery(limitsOptions.listQueryOptions(spaceId));
  const limits = toSingleLimits(items);
  const { byMeter, columns: allColumns } = createYearTable(consumptions, previousYear);
  const columns = onlyTotals ? allColumns.filter(isTotal) : allColumns;
  const reachedLimits = columns.flatMap((column) =>
    column.months
      .map((_, index) => findReachedLimits(column, limits, year, index))
      .filter((item) => item !== undefined),
  );
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  // The target stays set while the dialog closes, so its content does not disappear before the dialog does.
  const [readings, setReadings] = useState<ReadingsTarget>();
  const [isReadingsOpen, setIsReadingsOpen] = useState(false);

  function openReadings(button: HTMLElement, { meterId, resource }: YearColumn, month: Months) {
    setReadings({
      cell: button.closest('td, th'),
      date: getEntryDate(year, month),
      meterId,
      resource,
    });
    setIsReadingsOpen(true);
  }

  return (
    <section aria-label='Annual overview' className='space-y-4'>
      {columns.length === 0 ? (
        <p className='text-muted-foreground rounded-lg border border-dashed px-4 py-8 text-center text-sm'>
          No consumptions in {year}.
        </p>
      ) : (
        <div className='overflow-hidden rounded-lg border'>
          <Table aria-label='Annual overview' className='tabular-nums'>
            <TableHeader>
              <TableRow>
                <TableHead className='bg-background sticky left-0 bg-clip-padding px-4' scope='col'>
                  Month
                </TableHead>
                {columns.map((column) => (
                  <TableHead key={column.id} className='px-4 py-2 text-right' scope='col'>
                    <span className='flex items-center justify-end gap-2'>
                      {/* The total stands for the resource when the columns are its meters. */}
                      {canRecord && column.id === column.resource.id ? (
                        <ReadingsButton
                          aria-label={`Add ${column.resource.name} consumption`}
                          className='text-muted-foreground'
                          date={getEntryDate(year, 'december')}
                          size='icon-sm'
                          title={`Add ${column.resource.name} consumption`}
                          variant='ghost'
                          onLoaded={(button) => openReadings(button, column, 'december')}
                        >
                          <PlusIcon />
                        </ReadingsButton>
                      ) : null}
                      {byMeter ? null : (
                        <ResourceIcon
                          className='size-4 shrink-0'
                          color={column.resource.color}
                          name={column.resource.icon}
                        />
                      )}
                      {column.label}
                    </span>
                    <span className='text-muted-foreground text-xs font-normal'>{column.resource.unit}</span>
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
                  {columns.map((column) => (
                    <YearCell
                      key={column.id}
                      column={column}
                      editable={canRecord && !isFutureMonth(year, getMonthFromIndex(index))}
                      monthIndex={index}
                      reachedLimits={findReachedLimits(column, limits, year, index)}
                      year={year}
                      onAdd={(button) => openReadings(button, column, getMonthFromIndex(index))}
                    />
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
                    {change === undefined ? '–' : formatChange(change)}
                  </TableCell>
                ))}
              </TableRow>
              <YearCostRows columnIds={columns.map(({ id }) => id)} costs={costs} year={year} />
            </TableFooter>
          </Table>
        </div>
      )}
      {reachedLimits.length > 0 ? (
        <p className='text-muted-foreground flex items-start gap-1.5 text-xs'>
          <TriangleAlert aria-hidden className='mt-0.5 size-3 shrink-0 text-amber-700 dark:text-amber-400' />
          <span>
            Reaches an active monthly limit.{' '}
            {reachedLimits.some(({ onlyRooms }) => onlyRooms)
              ? 'Without color, only a room reaches its own limit. '
              : null}
            Earlier months are compared with the current limit as well.
          </span>
        </p>
      ) : null}
      {columns.some(({ change }) => change !== undefined) ? (
        <p className='text-muted-foreground text-xs'>
          The change from {year - 1} only covers the months that both years have reached.
        </p>
      ) : null}
      {readings ? (
        <ReadingsDialog
          // Saving replaces the button of an empty cell with a link, so the focus returns to whatever the cell contains.
          finalFocus={() => readings.cell?.querySelector<HTMLElement>('a, button') ?? true}
          initialDate={readings.date}
          meterId={readings.meterId}
          open={isReadingsOpen}
          resource={readings.resource}
          onOpenChange={setIsReadingsOpen}
        />
      ) : null}
    </section>
  );
}
