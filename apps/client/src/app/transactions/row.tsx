import { SpacePermissions } from '@kijk/api/spaces/permissions';
import type { Transaction } from '@kijk/api/transactions/types';
import { Badge } from '@kijk/ui/components/badge';
import { Checkbox } from '@kijk/ui/components/checkbox';
import { TableCell, TableRow } from '@kijk/ui/components/table';
import { cn } from 'cn';

import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { formatCalendarDate, formatStringToCurrency } from '@/shared/utils/format';

import { CategorySelect } from './category-select';
import { DeleteButton, EditButton, EditTransactionDialog } from './row-actions';

interface TransactionRowProps {
  selection?: { checked: boolean; onChange: (checked: boolean) => void };
  transaction: Transaction;
}

export function TransactionRow({ selection, transaction }: TransactionRowProps) {
  const canRecord = useSpacePermission(SpacePermissions.finances.record);
  const amount = Number(transaction.amount);
  const counterparty = transaction.counterparty ?? '—';
  const date = formatCalendarDate(transaction.bookingDate);

  return (
    <TableRow className='relative'>
      {selection && (
        <TableCell className='relative z-1'>
          <Checkbox
            aria-label='Select transaction'
            checked={selection.checked}
            onCheckedChange={(checked) => selection.onChange(checked === true)}
          />
        </TableCell>
      )}
      <TableCell className='hidden whitespace-nowrap @2xl/transactions:table-cell'>{date}</TableCell>
      <TableCell className='w-full max-w-0 @2xl/transactions:hidden'>
        {canRecord ? (
          <EditTransactionDialog transaction={transaction}>
            <button
              className='focus-visible:ring-ring/50 block w-full truncate rounded-sm text-left font-medium outline-none after:absolute after:inset-0 focus-visible:ring-3'
              type='button'
            >
              <span className='sr-only'>Edit </span>
              {counterparty}
            </button>
          </EditTransactionDialog>
        ) : (
          <div className='font-medium wrap-break-word whitespace-normal'>{counterparty}</div>
        )}
        <div className='text-muted-foreground truncate text-xs'>
          {[date, transaction.status === 'Pending' && 'Pending', transaction.isTransfer && 'Transfer']
            .filter(Boolean)
            .join(' · ')}
        </div>
        {/* Everyone else sees these details in the opened transaction. */}
        {!canRecord && (
          <div className='text-muted-foreground text-xs wrap-break-word whitespace-normal'>
            <div>{transaction.purpose}</div>
            <div>{transaction.accountName}</div>
          </div>
        )}
      </TableCell>
      <TableCell className='hidden @2xl/transactions:table-cell'>
        <div className='font-medium'>{counterparty}</div>
        {transaction.purpose && (
          <div className='text-muted-foreground max-w-80 truncate text-xs'>{transaction.purpose}</div>
        )}
        <div className='mt-1 flex flex-wrap gap-1'>
          {transaction.status === 'Pending' && <Badge variant='outline'>Pending</Badge>}
          {transaction.isTransfer && <Badge variant='outline'>Transfer</Badge>}
          {transaction.accountName && <Badge variant='secondary'>{transaction.accountName}</Badge>}
        </div>
      </TableCell>
      <TableCell className='hidden @2xl/transactions:table-cell'>
        <CategorySelect disabled={!canRecord} transaction={transaction} />
      </TableCell>
      <TableCell className='text-right whitespace-nowrap'>
        <div className={cn('font-medium', amount > 0 && 'text-emerald-600')}>{formatStringToCurrency(amount)}</div>
        <div className='text-muted-foreground ml-auto max-w-32 truncate text-xs @2xl/transactions:hidden'>
          {transaction.categoryName ?? 'Uncategorized'}
        </div>
      </TableCell>
      <TableCell className='hidden @2xl/transactions:table-cell'>
        <div className='flex justify-end gap-1'>
          <EditButton disabled={!canRecord} transaction={transaction} />
          <DeleteButton disabled={!canRecord} transaction={transaction} />
        </div>
      </TableCell>
    </TableRow>
  );
}
