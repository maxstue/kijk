import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@kijk/ui/components/table';
import { Link } from '@tanstack/react-router';

import { ResourceIcon } from '@/shared/components/resource-icon';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Consumption } from '@/shared/types/domain';
import { getMonthFromIndex } from '@/shared/utils/months';

import { createAnnualColumns } from './helpers';
import { LimitWarning } from './limit-warning';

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
  /** Entries of the year before. */
  previousYear: Consumption[];
  year: number;
}

/** Year view: consumption per month and resource, or per meter when only one resource is shown. */
export function ConsumptionAnnualView({ consumptions, previousYear, year }: Props) {
  const spaceId = useSpaceId();
  const columns = createAnnualColumns(consumptions, previousYear);

  if (columns.length === 0) {
    return (
      <p className='text-muted-foreground rounded-lg border border-dashed px-4 py-8 text-center text-sm'>
        No consumptions in {year}.
      </p>
    );
  }

  const hasMeterColumns = columns.length > 1 && columns.every((item) => item.resource.id === columns[0].resource.id);

  return (
    <section aria-labelledby='annual-overview-heading' className='space-y-4'>
      <div className='space-y-1'>
        <h3 id='annual-overview-heading' className='text-lg font-semibold tracking-tight'>
          Annual overview
        </h3>
        <p className='text-muted-foreground text-sm'>Open a month to see its entries.</p>
      </div>
      <div className='overflow-hidden rounded-lg border'>
        <Table aria-labelledby='annual-overview-heading' className='tabular-nums'>
          <TableHeader>
            <TableRow>
              <TableHead className='bg-background sticky left-0 px-4' scope='col'>
                Month
              </TableHead>
              {columns.map(({ id, label, resource }) => (
                <TableHead key={id} className='px-4 py-2 text-right' scope='col'>
                  <span className='flex items-center justify-end gap-2'>
                    {hasMeterColumns ? null : (
                      <>
                        <LimitWarning resourceId={resource.id} />
                        <ResourceIcon className='size-4 shrink-0' color={resource.color} name={resource.icon} />
                      </>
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
              <TableRow key={label}>
                <TableHead className='bg-background sticky left-0 px-4 font-normal' scope='row'>
                  <Link
                    className='underline-offset-4 hover:underline'
                    params={{ spaceId }}
                    search={(previous) => ({ ...previous, month: getMonthFromIndex(index), view: 'month', year })}
                    to='/$spaceId/consumptions'
                  >
                    {label}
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
            <TableRow>
              <TableHead className='bg-muted sticky left-0 px-4' scope='row'>
                Total
              </TableHead>
              {columns.map(({ id, total }) => (
                <TableCell key={id} className='px-4 text-right'>
                  {total.toLocaleString()}
                </TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableHead
                className='bg-muted sticky left-0 px-4 font-normal'
                scope='row'
                title={`Compares the same months of ${year - 1}, up to the latest entry of ${year}`}
              >
                Change from {year - 1}
              </TableHead>
              {columns.map(({ change, id }) => (
                <TableCell key={id} className='px-4 text-right font-normal'>
                  {change === undefined ? '–' : changeFormatter.format(change)}
                </TableCell>
              ))}
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </section>
  );
}
