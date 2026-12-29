import type { TodoOccurrence } from '@kijk/api/todos/types';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@kijk/ui/components/collapsible';
import { cn } from 'cn';
import { ChevronRight } from 'lucide-react';

import { formatLongDay, formatWeekday } from '@/app/todos/helpers';
import { Occurrence } from '@/app/todos/occurrence';
import type { TodoSelection } from '@/app/todos/types';

interface Props {
  canManage: boolean;
  days: string[];
  items: TodoOccurrence[];
  onSelect: (selection: TodoSelection) => void;
  today: string;
}

/** The todos of a week: one column per day, or a list of the days with open todos on smaller screens. */
export function Week({ days, items, ...props }: Props) {
  const done = items.filter(({ status }) => status === 'Done');
  return (
    <>
      <ol aria-label='Week' className='grid gap-6 xl:min-h-96 xl:grid-cols-7 xl:gap-1'>
        {days.map((day) => (
          <Day key={day} {...props} day={day} items={items.filter((item) => item.day === day)} />
        ))}
      </ol>
      {done.length > 0 && (
        <Collapsible className='xl:hidden'>
          <CollapsibleTrigger className='group text-muted-foreground flex h-9 items-center gap-2 text-sm font-medium'>
            <ChevronRight className='size-4 group-data-panel-open:rotate-90' />
            {done.length} done
          </CollapsibleTrigger>
          <CollapsibleContent>
            <Occurrences {...props} items={done} />
          </CollapsibleContent>
        </Collapsible>
      )}
    </>
  );
}

interface DayProps extends Omit<Props, 'days'> {
  day: string;
}

function Day({ day, items, ...props }: DayProps) {
  const isToday = day === props.today;
  const hasOpen = items.some(({ status }) => status !== 'Done');
  return (
    <li
      aria-current={isToday ? 'date' : undefined}
      className={cn(
        'min-w-0 xl:rounded-lg xl:p-1.5',
        isToday && 'xl:bg-muted',
        // The done ones have their own list there.
        !hasOpen && !isToday && 'max-xl:hidden',
      )}
    >
      <h2 className={cn('text-sm font-medium xl:px-1.5 xl:pb-3', !isToday && 'max-xl:text-muted-foreground')}>
        <span className='xl:hidden'>
          {isToday && 'Today, '}
          {formatLongDay(day)}
        </span>
        <span className='flex justify-between gap-2 max-xl:hidden'>
          <span>
            {formatWeekday(day)}{' '}
            <span className={cn('tabular-nums', !isToday && 'text-muted-foreground font-normal')}>
              {Number(day.slice(-2))}
            </span>
          </span>
          {isToday && <span className='text-xs leading-5'>Today</span>}
        </span>
      </h2>
      <Occurrences {...props} hidesDone items={items} />
      {isToday && !hasOpen && <p className='text-muted-foreground py-3 text-sm xl:hidden'>Nothing left to do.</p>}
    </li>
  );
}

interface OccurrencesProps extends Omit<Props, 'days'> {
  /** Hides the done ones on smaller screens. */
  hidesDone?: boolean;
}

function Occurrences({ hidesDone = false, items, ...props }: OccurrencesProps) {
  return (
    <ul className={cn('grid grid-cols-1 xl:gap-1.5', hidesDone && 'max-xl:*:data-done:hidden')}>
      {items.map((item) => (
        <Occurrence key={item.completionId ?? `${item.todoId}-${item.dueOn}`} {...props} item={item} />
      ))}
    </ul>
  );
}
