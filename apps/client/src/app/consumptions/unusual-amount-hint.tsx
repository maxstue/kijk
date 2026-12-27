import type { ConsumptionReference } from '@kijk/api/consumptions/types';
import { TriangleAlert } from 'lucide-react';

interface Props {
  /** Entered amount or consumption since the previous reading; missing while the value is incomplete. */
  amount?: number;
  /** Highest amount to expect; missing while there are too few entries to compare with. */
  expectedMaximum?: ConsumptionReference['expectedMaximum'];
  unit: string;
}

/** Points out a probable typing error when the consumption is far above the previous maximum; saving stays possible. */
export function UnusualAmountHint({ amount, expectedMaximum, unit }: Props) {
  const isUnusual = amount !== undefined && expectedMaximum && amount > Number(expectedMaximum.unusualAbove);

  return (
    // Stays in the accessibility tree while empty, so screen readers announce a new hint.
    <div className='col-span-full empty:sr-only' role='status'>
      {isUnusual ? (
        <p className='flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400'>
          <TriangleAlert aria-hidden className='mt-0.5 size-4 shrink-0' />
          Unusually high. So far, it was at most about{' '}
          {Number(expectedMaximum.amount).toLocaleString(undefined, { maximumSignificantDigits: 2 })} {unit} in{' '}
          {expectedMaximum.days} days. Is the value correct?
        </p>
      ) : null}
    </div>
  );
}
