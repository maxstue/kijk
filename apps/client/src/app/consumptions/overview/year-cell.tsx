import { buttonVariants } from '@kijk/ui/components/button';
import { TableCell } from '@kijk/ui/components/table';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { PlusIcon } from 'lucide-react';

import { getEntryDate } from '@/app/consumptions/helpers';
import { ReadingsButton } from '@/app/consumptions/readings/button';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { formatMonthYear, getMonthFromIndex } from '@/shared/utils/months';

import type { YearColumn } from './year-table';

/** Fills the cell; the row already has the usual hover color of a button. */
const actionClassName =
  'h-10 w-full justify-end rounded-none px-4 font-normal hover:bg-foreground/10 focus-visible:ring-inset active:bg-foreground/10 dark:hover:bg-foreground/10 dark:active:bg-foreground/10';
const linkClassName = cn(buttonVariants({ variant: 'ghost' }), actionClassName);

interface Props {
  column: YearColumn;
  /** Whether the entries can be added and changed here; otherwise the cell is plain text. */
  editable: boolean;
  /** 0-based index of the month. */
  monthIndex: number;
  year: number;
  /** Called with the button of an empty cell once the readings form can open. */
  onAdd: (button: HTMLElement) => void;
}

/** Consumption of a month: adds the first entry, edits the only one, or leads to the month with all of them. */
export function YearCell({ column, editable, monthIndex, onAdd, year }: Props) {
  const spaceId = useSpaceId();
  const { id, label, resource } = column;
  const entries = column.entries[monthIndex];
  const value = column.months[monthIndex]?.toLocaleString();

  if (!editable) {
    return (
      <TableCell className='px-4 text-right'>{value ?? <span className='text-muted-foreground'>–</span>}</TableCell>
    );
  }

  const name = id === resource.id ? resource.name : `${resource.name} (${label})`;
  const period = formatMonthYear(year, monthIndex + 1);

  if (entries.length === 0) {
    return (
      <TableCell className='p-0'>
        <ReadingsButton
          aria-label={`Add ${name} consumption for ${period}`}
          className={actionClassName}
          date={getEntryDate(year, getMonthFromIndex(monthIndex))}
          variant='ghost'
          onLoaded={onAdd}
        >
          <span className='text-muted-foreground group-hover/button:hidden group-focus-visible/button:hidden'>–</span>
          <PlusIcon className='hidden group-hover/button:block group-focus-visible/button:block' />
        </ReadingsButton>
      </TableCell>
    );
  }

  return (
    <TableCell className='p-0'>
      {entries.length === 1 ? (
        <Link
          aria-label={`Edit ${name} consumption for ${period}: ${value} ${resource.unit}`}
          className={linkClassName}
          params={{ consumptionId: entries[0].id, spaceId }}
          search={(previous) => previous}
          title='Edit entry'
          from='/$spaceId/consumptions'
          to='/$spaceId/consumptions/$consumptionId'
        >
          {value}
        </Link>
      ) : (
        <Link
          aria-label={`Show ${entries.length} ${name} entries for ${period}: ${value} ${resource.unit}`}
          className={linkClassName}
          params={{ spaceId }}
          search={(previous) => ({ ...previous, month: getMonthFromIndex(monthIndex), view: 'month', year })}
          title={`Show ${entries.length} entries`}
          to='/$spaceId/consumptions'
        >
          {value}
        </Link>
      )}
    </TableCell>
  );
}
