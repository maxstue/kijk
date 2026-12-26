import { TriangleAlert } from 'lucide-react';

import { findExceededMaximum } from '@/app/consumptions/helpers';
import type { Consumption } from '@/shared/types/domain';

interface Props {
  /** Entered amount or consumption since the previous reading; missing while the value is incomplete. */
  amount?: number;
  /** All entries of the space, newest first. */
  consumptions: Consumption[];
  date?: Date;
  /** The entry being edited. */
  entryId?: string;
  meterId?: string;
  unit: string;
}

/** Points out a probable typing error when the consumption is far above the previous maximum; saving stays possible. */
export function UnusualAmountHint({ amount, consumptions, date, entryId, meterId, unit }: Props) {
  const exceeded =
    amount === undefined || !date ? undefined : findExceededMaximum(consumptions, { amount, date, entryId, meterId });

  return (
    // Stays in the accessibility tree while empty, so screen readers announce a new hint.
    <div className='col-span-full empty:sr-only' role='status'>
      {exceeded ? (
        <p className='flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400'>
          <TriangleAlert aria-hidden className='mt-0.5 size-4 shrink-0' />
          Unusually high. So far, it was at most about{' '}
          {exceeded.maximum.toLocaleString(undefined, { maximumSignificantDigits: 2 })} {unit} in {exceeded.days} days.
          Is the value correct?
        </p>
      ) : null}
    </div>
  );
}
