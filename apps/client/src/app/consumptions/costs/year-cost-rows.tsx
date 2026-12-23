import type { Cost } from '@kijk/api/costs/types';
import { TableCell, TableHead, TableRow } from '@kijk/ui/components/table';

import { getCostChange, getUnitPrice, sumYearCosts } from '@/app/consumptions/costs/helpers';
import { formatStringToCurrency, formatUnitPrice } from '@/shared/utils/format';

const changeFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero',
  style: 'percent',
});

interface Props {
  /** Ids of the table columns; those that are no resource, e.g. meters, stay empty. */
  columnIds: string[];
  costs: Cost[];
  year: number;
}

/** Footer rows of the year table with the cost of each resource; nothing when the year has none. */
export function YearCostRows({ columnIds, costs, year }: Props) {
  const columns = columnIds.map((id) => ({
    current: sumYearCosts(costs, id, year),
    id,
    previous: sumYearCosts(costs, id, year - 1),
  }));
  if (columns.every(({ current }) => !current)) {
    return null;
  }

  return (
    <>
      <TableRow className='border-0'>
        <TableHead className='bg-muted sticky left-0 bg-clip-padding px-4' scope='row'>
          Cost
        </TableHead>
        {columns.map(({ current, id }) => (
          <TableCell key={id} className='px-4 text-right'>
            {current ? formatStringToCurrency(current.amount) : null}
            {current && current.months !== 12 ? (
              <span className='text-muted-foreground block text-xs font-normal'>
                {current.months < 12 ? `${current.months} of 12 months` : `${current.months} months`}
              </span>
            ) : null}
          </TableCell>
        ))}
      </TableRow>
      <TableRow className='border-0'>
        <TableHead className='bg-muted sticky left-0 bg-clip-padding px-4 font-normal' scope='row'>
          Ø per unit
        </TableHead>
        {columns.map(({ current, id }) => {
          const unitPrice = current && getUnitPrice(current);
          return (
            <TableCell key={id} className='px-4 text-right font-normal'>
              {unitPrice === undefined ? current && '–' : formatUnitPrice(unitPrice)}
            </TableCell>
          );
        })}
      </TableRow>
      <TableRow>
        <TableHead className='bg-muted sticky left-0 bg-clip-padding px-4 font-normal' scope='row'>
          Cost vs. {year - 1}
        </TableHead>
        {columns.map(({ current, id, previous }) => {
          const change = getCostChange(current, previous);
          return (
            <TableCell key={id} className='px-4 text-right font-normal'>
              {change === undefined ? current && '–' : changeFormatter.format(change)}
            </TableCell>
          );
        })}
      </TableRow>
    </>
  );
}
