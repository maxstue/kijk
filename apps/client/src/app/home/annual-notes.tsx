import { months } from './constants';

interface Props {
  /** Notes from January to December. */
  notes: string[][];
  /** Color of the markers in the chart. */
  color: string;
}

/** The notes behind the markers of the chart, readable without pointing at them. */
export function AnnualNotes({ notes, color }: Props) {
  if (notes.every((items) => items.length === 0)) {
    return null;
  }
  return (
    <ul aria-label='Notes' className='grid gap-x-6 gap-y-1.5 text-sm @3xl/home:grid-cols-2'>
      {notes.map((items, index) =>
        items.length === 0 ? null : (
          <li key={months[index]} className='flex min-w-0 items-baseline gap-2'>
            <span aria-hidden className='size-2 shrink-0 rounded-full' style={{ backgroundColor: color }} />
            <span className='text-muted-foreground w-8 shrink-0'>{months[index]}</span>
            <span className='min-w-0 wrap-anywhere'>{items.join(' · ')}</span>
          </li>
        ),
      )}
    </ul>
  );
}
