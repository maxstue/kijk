import type { CsvRowError } from '@kijk/api/csv/types';
import { Alert } from '@kijk/ui/components/alert';
import { cn } from 'cn';
import { TriangleAlert } from 'lucide-react';
import type { ComponentProps } from 'react';

interface Props extends ComponentProps<typeof Alert> {}

interface CsvRowErrorsListProps extends ComponentProps<'details'> {
  rows: CsvRowError[];
  /** The number of all row errors when `rows` only holds a sample. */
  total?: number;
}

/** Formats ascending row numbers and joins neighbours to ranges, e.g. `Rows 2, 4–6`. */
function formatRows(rows: CsvRowError[]) {
  const ranges: Array<{ start: number; end: number }> = [];
  for (const row of rows) {
    const rowNumber = Number(row.rowNumber);
    const last = ranges.at(-1);
    if (last?.end === rowNumber - 1) {
      last.end = rowNumber;
    } else {
      ranges.push({ start: rowNumber, end: rowNumber });
    }
  }
  const labels = ranges.map(({ start, end }) => (start === end ? start : `${start}–${end}`));
  return `${rows.length === 1 ? 'Row' : 'Rows'} ${labels.join(', ')}`;
}

/**
 * Alert for rows of an uploaded CSV file that could not be read or imported; compose it with `AlertTitle` and
 * `AlertDescription`.
 */
function CsvRowErrors({ children, ...props }: Props) {
  return (
    <Alert data-slot='csv-row-errors' {...props}>
      <TriangleAlert />
      {children}
    </Alert>
  );
}

/**
 * Collapsible list of the errors with the rows they affect; `children` replace the default summary text. A long list
 * scrolls on its own, so the actions around it stay in view.
 */
function CsvRowErrorsList({ className, children, rows, total, ...props }: CsvRowErrorsListProps) {
  const hidden = (total ?? rows.length) - rows.length;
  const rowsByError = Map.groupBy(rows, (row) => row.errors);

  return (
    <details data-slot='csv-row-errors-list' className={cn('mt-1', className)} {...props}>
      <summary className='cursor-pointer'>{children ?? 'Show rows'}</summary>
      <ul className='mt-2 max-h-48 list-disc space-y-1 overflow-y-auto pl-4'>
        {[...rowsByError].map(([error, affectedRows]) => (
          <li key={error}>
            {formatRows(affectedRows)}: {error}
          </li>
        ))}
        {hidden > 0 && <li>… and {hidden} more rows</li>}
      </ul>
    </details>
  );
}

export { CsvRowErrors, CsvRowErrorsList };
