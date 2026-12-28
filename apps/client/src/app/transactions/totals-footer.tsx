import { TableCell, TableFooter, TableRow } from '@kijk/ui/components/table';
import { cn } from 'cn';

import { formatStringToCurrency } from '@/shared/utils/format';

interface TotalsFooterProps {
  incoming: number;
  outgoing: number;
  /** Whether the table has a column of checkboxes. */
  selectable: boolean;
  totalCount: number;
}

/** Sums of all transactions matching the filters, across every page. */
export function TotalsFooter({ incoming, outgoing, selectable, totalCount }: TotalsFooterProps) {
  const net = incoming + outgoing;
  const checkboxColumns = selectable ? 1 : 0;
  const label = (
    <div className='flex flex-wrap items-baseline gap-x-4 gap-y-1'>
      <span className='font-medium'>
        Total · {totalCount} {totalCount === 1 ? 'transaction' : 'transactions'}
      </span>
      <span className='text-muted-foreground text-xs font-normal'>
        <span className='text-emerald-600'>{formatStringToCurrency(incoming)}</span> in ·{' '}
        {formatStringToCurrency(outgoing)} out
      </span>
    </div>
  );

  return (
    <TableFooter>
      <TableRow>
        {/* The narrow table has fewer columns. */}
        <TableCell className='@2xl/transactions:hidden' colSpan={checkboxColumns + 1}>
          {label}
        </TableCell>
        <TableCell className='hidden @2xl/transactions:table-cell' colSpan={checkboxColumns + 3}>
          {label}
        </TableCell>
        <TableCell className={cn('text-right font-semibold whitespace-nowrap', net > 0 && 'text-emerald-600')}>
          {formatStringToCurrency(net)}
        </TableCell>
        <TableCell className='hidden @2xl/transactions:table-cell' />
      </TableRow>
    </TableFooter>
  );
}
