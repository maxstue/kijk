import { months } from './constants';
import type { AnnualEvent } from './types';

interface Props {
  events: AnnualEvent[];
  /** Color of the markers in the chart. */
  color: string;
}

/** The notes behind the markers of the chart, readable without pointing at them. */
export function AnnualEvents({ events, color }: Props) {
  return (
    <ul aria-label='Notes' className='grid gap-x-6 gap-y-1.5 text-sm @3xl/home:grid-cols-2'>
      {events.map(({ month, notes }) => (
        <li key={month} className='flex min-w-0 items-baseline gap-2'>
          <span aria-hidden className='size-2 shrink-0 rounded-full' style={{ backgroundColor: color }} />
          <span className='text-muted-foreground w-8 shrink-0'>{months[month - 1]}</span>
          <span className='min-w-0 wrap-anywhere'>{notes.join(' · ')}</span>
        </li>
      ))}
    </ul>
  );
}
