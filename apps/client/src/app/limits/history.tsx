import type { Limit } from '@kijk/api/limits/types';
import { Badge } from '@kijk/ui/components/badge';
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@kijk/ui/components/dialog';
import { useRef } from 'react';

interface LimitHistoryContentProps {
  limit: Limit;
}

const periodDateFormatter = new Intl.DateTimeFormat(typeof navigator === 'undefined' ? 'en' : navigator.language, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

function formatPeriodDate(value: string | number) {
  return periodDateFormatter.format(new Date(value));
}

/** Shows recorded calendar periods using the limit's current settings. */
export function LimitHistoryContent({ limit }: LimitHistoryContentProps) {
  const historyRef = useRef<HTMLUListElement>(null);
  const history = limit.history ?? [];
  const completed = history.filter((period) => period.isComplete);
  const reached = completed.filter((period) => period.isExceeded).length;

  return (
    <DialogContent
      initialFocus={history.length > 0 ? historyRef : undefined}
      className='h-[calc(100dvh-1rem)] max-h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden p-4 sm:h-144 sm:max-h-[calc(100dvh-2rem)] sm:max-w-2xl sm:p-8 lg:h-160'
    >
      <DialogHeader className='pr-8'>
        <DialogTitle>{limit.name} history</DialogTitle>
        <DialogDescription>
          Limit reached in {reached} of {completed.length} completed recorded periods. Evaluated against the current
          limit of {Number(limit.limit).toLocaleString()} {limit.resource.unit} per {limit.period.toLowerCase()}.
          Periods without readings are omitted; later corrections update this history.
        </DialogDescription>
      </DialogHeader>
      {history.length === 0 ? (
        <p className='text-muted-foreground py-6 text-sm'>No consumption recorded for this limit yet.</p>
      ) : (
        <ul
          ref={historyRef}
          aria-label='Recorded periods'
          tabIndex={-1}
          className='focus-visible:ring-ring min-h-0 divide-y overflow-y-auto overscroll-contain rounded-sm pr-2 focus-visible:ring-2 focus-visible:outline-none'
        >
          {history.map((period) => (
            <li key={period.periodStart} className='flex flex-wrap items-center justify-between gap-3 py-3'>
              <div className='flex flex-col gap-1'>
                <p className='text-sm font-medium'>
                  <time dateTime={period.periodStart}>{formatPeriodDate(period.periodStart)}</time>
                  {' – '}
                  {formatPeriodDate(new Date(period.periodEnd).getTime() - 86_400_000)}
                </p>
                <p className='text-muted-foreground text-sm'>
                  {Number(period.actualValue).toLocaleString()} / {Number(limit.limit).toLocaleString()}{' '}
                  {limit.resource.unit}
                  {!period.isComplete && ' · In progress'}
                </p>
              </div>
              <PeriodStatus period={period} rooms={limit.rooms} />
            </li>
          ))}
        </ul>
      )}
    </DialogContent>
  );
}

interface PeriodStatusProps extends Pick<Limit, 'rooms'> {
  period: Limit['history'][number];
}

/** Whether the resource reached its limit in the period, and which of its rooms did. */
function PeriodStatus({ period: { isExceeded, periodStart }, rooms }: PeriodStatusProps) {
  const reachedRooms = rooms.filter(({ history }) =>
    history.some((period) => period.isExceeded && period.periodStart === periodStart),
  );

  return (
    <div className='flex flex-wrap gap-1.5'>
      {reachedRooms.map(({ room }) => (
        <Badge key={room} variant='destructive'>
          {room} reached
        </Badge>
      ))}
      {isExceeded ? <Badge variant='destructive'>Limit reached</Badge> : null}
      {!isExceeded && reachedRooms.length === 0 ? <Badge variant='secondary'>Below limit</Badge> : null}
    </div>
  );
}
