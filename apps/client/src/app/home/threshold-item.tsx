import { Badge } from '@kijk/ui/components/badge';
import { Progress } from '@kijk/ui/components/progress';

interface Props {
  name: string;
  /** The period of the values, unless it is the selected month. */
  period?: string;
  actual: number;
  threshold: number;
  unit: string;
  percentage: number | null;
  remaining: number;
  overrun: number;
}

/** Compact usage row shared by consumption limits and financial budgets. */
export function ThresholdItem({ name, period, actual, threshold, unit, percentage, remaining, overrun }: Props) {
  return (
    <article className='flex min-w-0 flex-col gap-2 border-b pb-4 last:border-0 last:pb-0'>
      <div className='flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1'>
        <div className='flex min-w-0 flex-wrap items-baseline gap-x-2'>
          <h3 className='text-sm font-medium'>{name}</h3>
          {period ? <p className='text-muted-foreground text-xs'>{period}</p> : null}
        </div>
        <p className='text-sm font-semibold tabular-nums'>
          {actual.toLocaleString()} / {threshold.toLocaleString()} {unit}
        </p>
      </div>
      {percentage != null && (
        <Progress
          className={overrun > 0 ? '[&_[data-slot=progress-indicator]]:bg-destructive w-full' : 'w-full'}
          value={Math.max(0, Math.min(100, percentage))}
          max={100}
          aria-label={`${name} utilization`}
        />
      )}
      <div className='text-muted-foreground flex min-h-5 flex-wrap items-center justify-between gap-2 text-xs'>
        {overrun > 0 ? (
          <Badge variant='destructive'>
            {overrun.toLocaleString()} {unit} over
          </Badge>
        ) : (
          <p>{remaining === 0 ? 'Limit reached' : `${remaining.toLocaleString()} ${unit} remaining`}</p>
        )}
        {percentage != null && <p className='font-medium tabular-nums'>{percentage.toLocaleString()} %</p>}
      </div>
    </article>
  );
}
