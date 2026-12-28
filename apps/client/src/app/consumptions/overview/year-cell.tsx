import { buttonVariants } from '@kijk/ui/components/button';
import { TableCell } from '@kijk/ui/components/table';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { PlusIcon, TriangleAlert } from 'lucide-react';

import { getEntryDate } from '@/app/consumptions/helpers';
import { ReadingsButton } from '@/app/consumptions/readings/button';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { formatMonthYear, getMonthFromIndex } from '@/shared/utils/months';

import type { ReachedLimits, YearColumn } from './year-table';

/** Fills the cell; the row already has the usual hover color of a button. */
const actionClassName =
  'h-10 w-full justify-end rounded-none px-4 font-normal hover:bg-foreground/10 focus-visible:ring-inset active:bg-foreground/10 dark:hover:bg-foreground/10 dark:active:bg-foreground/10';
const linkClassName = cn(buttonVariants({ variant: 'ghost' }), actionClassName, 'hover:text-inherit');
const reachedClassName = 'text-amber-700 dark:text-amber-400';

interface Props {
  column: YearColumn;
  /** Whether the entries can be added and changed here; otherwise the cell is plain text. */
  editable: boolean;
  /** 0-based index of the month. */
  monthIndex: number;
  /** The monthly limits that the consumption reaches, if any. */
  reachedLimits?: ReachedLimits;
  year: number;
  /** Called with the button of an empty cell once the readings form can open. */
  onAdd: (button: HTMLElement) => void;
}

/** Consumption of a month: adds the first entry, edits the only one, or leads to the month with all of them. */
export function YearCell({ column, editable, monthIndex, onAdd, reachedLimits, year }: Props) {
  const spaceId = useSpaceId();
  const { id, label, resource } = column;
  const entries = column.entries[monthIndex];
  const value = column.months[monthIndex]?.toLocaleString();

  const limitText = reachedLimits?.limits
    .map(({ actualValue, limit, room }) => {
      const limitWithUnit = `${Number(limit).toLocaleString()} ${resource.unit}`;
      return reachedLimits.onlyRooms
        ? `${room} reached its limit: ${Number(actualValue).toLocaleString()} of ${limitWithUnit}`
        : `Limit of ${limitWithUnit} reached`;
    })
    .join('. ');
  // Without the color when only a room reached its limit, because the shown value itself did not.
  const highlight = reachedLimits && !reachedLimits.onlyRooms && reachedClassName;
  const withLimit = (text: string) => (limitText ? `${text}. ${limitText}` : text);
  const limitIcon = limitText ? (
    <TriangleAlert aria-hidden className={cn('size-3 shrink-0', !highlight && 'text-muted-foreground')} />
  ) : null;

  if (!editable) {
    return (
      <TableCell className={cn('px-4 text-right', highlight)} title={limitText}>
        <span className='inline-flex items-center gap-1.5'>
          {limitIcon}
          {value ?? <span className='text-muted-foreground'>–</span>}
          {limitText ? <span className='sr-only'>{limitText}</span> : null}
        </span>
      </TableCell>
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
    <TableCell className={cn('p-0', highlight)}>
      {entries.length === 1 ? (
        <Link
          aria-label={withLimit(`Edit ${name} consumption for ${period}: ${value} ${resource.unit}`)}
          className={linkClassName}
          params={{ consumptionId: entries[0].id, spaceId }}
          search={(previous) => previous}
          title={withLimit('Edit entry')}
          from='/$spaceId/consumptions'
          to='/$spaceId/consumptions/$consumptionId'
        >
          {limitIcon}
          {value}
        </Link>
      ) : (
        <Link
          aria-label={withLimit(`Show ${entries.length} ${name} entries for ${period}: ${value} ${resource.unit}`)}
          className={linkClassName}
          params={{ spaceId }}
          search={(previous) => ({ ...previous, month: getMonthFromIndex(monthIndex), view: 'month', year })}
          title={withLimit(`Show ${entries.length} entries`)}
          to='/$spaceId/consumptions'
        >
          {limitIcon}
          {value}
        </Link>
      )}
    </TableCell>
  );
}
