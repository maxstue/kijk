import { Progress } from '@kijk/ui/components/progress';
import { TriangleAlert } from 'lucide-react';

import { formatStringToCurrency } from '@/shared/utils/format';

import { getBudgetUsage } from './helpers';

interface BudgetBalanceProps {
  plannedCents: number;
  spentCents: number;
}

interface Props extends BudgetBalanceProps {
  label: string;
  monthly?: boolean;
  showPercentage?: boolean;
}

// Rounding must not suggest a threshold has been crossed before it has.
function usageLabel(percent: number | null) {
  if (percent === null) {
    return '€0 budget';
  }
  if (percent > 100 && percent < 100.5) {
    return '>100%';
  }
  if (percent < 100 && percent >= 99.5) {
    return '<100%';
  }
  if (percent < 80 && percent >= 79.5) {
    return '<80%';
  }
  return `${Math.round(percent)}%`;
}

function getProgressDisplay(plannedCents: number, spentCents: number) {
  const { percent, remaining, reached, over, approaching } = getBudgetUsage(plannedCents, spentCents);
  const used = usageLabel(percent);
  const indicator = over
    ? '[&_[data-slot=progress-indicator]]:bg-destructive'
    : approaching || reached
      ? '[&_[data-slot=progress-indicator]]:bg-warning'
      : '';
  const spent = formatStringToCurrency(spentCents / 100);
  const planned = formatStringToCurrency(plannedCents / 100);

  const status = over
    ? `${formatStringToCurrency(-remaining)} over budget`
    : reached
      ? 'Budget reached'
      : approaching
        ? 'Approaching budget'
        : '';
  const description = [percent === null ? null : `${used} used`, `${spent} spent of ${planned}`, status]
    .filter(Boolean)
    .join(', ');
  return { used, indicator, description, over, value: Math.min(100, percent ?? (over ? 100 : 0)) };
}

export function BudgetProgress({ label, plannedCents, spentCents, monthly, showPercentage = monthly }: Props) {
  const { used, indicator, description, over, value } = getProgressDisplay(plannedCents, spentCents);
  const size = monthly ? '[&_[data-slot=progress-track]]:h-2' : '[&_[data-slot=progress-track]]:h-1';
  return (
    <div className='flex items-center gap-3'>
      <Progress
        aria-label={label}
        aria-valuetext={description}
        className={`min-w-0 flex-1 [&_[data-slot=progress-indicator]]:motion-reduce:transition-none ${size} ${indicator}`}
        value={value}
      />
      {showPercentage && (
        <span className='flex min-w-16 items-center justify-end gap-1 text-sm font-medium'>
          {over && <TriangleAlert aria-hidden className='text-destructive size-4' />}
          <span>{used}</span>
        </span>
      )}
    </div>
  );
}

export function BudgetBalance({ plannedCents, spentCents }: BudgetBalanceProps) {
  const { remaining, reached, over, approaching } = getBudgetUsage(plannedCents, spentCents);
  if (reached) {
    return <span className='font-medium'>Budget reached</span>;
  }
  return (
    <span className={over ? 'font-semibold' : 'text-muted-foreground'}>
      <span>{formatStringToCurrency(Math.abs(remaining))}</span> {over ? 'over budget' : 'left'}
      {approaching && ' · Near limit'}
    </span>
  );
}
