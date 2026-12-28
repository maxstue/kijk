import type { Limit } from '@kijk/api/limits/types';
import { Badge } from '@kijk/ui/components/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@kijk/ui/components/card';
import { Progress } from '@kijk/ui/components/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@kijk/ui/components/table';
import { cn } from 'cn';

import { LimitActions } from './actions';
import type { LimitActionsProps, LimitsViewProps } from './types';

/** Compact comparison with responsive details and the same actions as the cards. */
export function LimitsList({ limits, canPlan, onAction }: LimitsViewProps) {
  return (
    <div className='min-w-0 rounded-xl border'>
      <Table aria-label='Consumption limits'>
        <TableHeader>
          <TableRow>
            <TableHead className='px-4'>Limit</TableHead>
            <TableHead className='hidden sm:table-cell'>Consumption</TableHead>
            <TableHead className='px-4 text-right'>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {limits.map((limit) => (
            <TableRow key={limit.id}>
              <TableCell className='max-w-0 px-4 py-4 whitespace-normal sm:w-1/3'>
                <div className='flex min-w-0 flex-col items-start gap-2'>
                  <span className='w-full truncate font-medium' title={limit.name}>
                    {limit.name}
                  </span>
                  <span className='text-muted-foreground text-xs'>
                    {limit.resource.name} · {limit.period}
                  </span>
                  <LimitStatus limit={limit} />
                  <div className='w-full sm:hidden'>
                    <LimitUsage limit={limit} />
                  </div>
                </div>
              </TableCell>
              <TableCell className='hidden py-4 sm:table-cell'>
                <div className='max-w-xs'>
                  <LimitUsage limit={limit} />
                </div>
              </TableCell>
              <TableCell className='w-px px-4 py-4 text-right'>
                <LimitActions limit={limit} canPlan={canPlan} onAction={onAction} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Card layout for inspecting individual limits. */
export function LimitsGrid({ limits, canPlan, onAction }: LimitsViewProps) {
  return (
    <ul aria-label='Consumption limits' className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'>
      {limits.map((limit) => (
        <li key={limit.id} className='min-w-0'>
          <LimitCard limit={limit} canPlan={canPlan} onAction={onAction} />
        </li>
      ))}
    </ul>
  );
}

function LimitCard({ limit, canPlan, onAction }: LimitActionsProps) {
  return (
    <Card
      className={cn(
        'h-full min-w-0 transition-shadow hover:shadow-md',
        limit.isExceeded && limit.active && 'border-destructive',
      )}
    >
      <CardHeader>
        <div className='flex items-start justify-between gap-3'>
          <div className='flex min-w-0 flex-col gap-2'>
            <CardTitle className='truncate' title={limit.name}>
              {limit.name}
            </CardTitle>
            <p className='text-muted-foreground text-sm'>
              {limit.resource.name} · {limit.period}
            </p>
          </div>
          <div className='flex items-center gap-1'>
            <LimitStatus limit={limit} />
            <LimitActions limit={limit} canPlan={canPlan} onAction={onAction} />
          </div>
        </div>
      </CardHeader>
      <CardContent className='flex flex-1 flex-col gap-4'>
        <LimitUsage limit={limit} />
        {limit.description && <p className='text-muted-foreground text-sm'>{limit.description}</p>}
      </CardContent>
    </Card>
  );
}

interface LimitDetailsProps {
  limit: Limit;
}

function LimitStatus({ limit }: LimitDetailsProps) {
  if (!limit.active) {
    return <Badge variant='secondary'>Paused</Badge>;
  }
  if (limit.isExceeded) {
    return <Badge variant='destructive'>Limit reached</Badge>;
  }
  const reachedRooms = limit.rooms.filter(({ isExceeded }) => isExceeded);
  if (reachedRooms.length > 0) {
    return (
      <Badge className='max-w-full' variant='destructive'>
        <span className='truncate'>
          {reachedRooms.length === 1 ? reachedRooms[0].room : `${reachedRooms.length} rooms`} reached
        </span>
      </Badge>
    );
  }
  return <Badge variant='secondary'>Active</Badge>;
}

/** Usage of the whole resource, followed by the rooms with a limit of their own. */
function LimitUsage({ limit }: LimitDetailsProps) {
  return (
    <div className='flex min-w-0 flex-col gap-4'>
      <TotalUsage limit={limit} />
      {limit.rooms.length > 0 ? <RoomUsages limit={limit} /> : null}
    </div>
  );
}

function TotalUsage({ limit }: LimitDetailsProps) {
  const percentage = Number(limit.utilizationPercentage);
  const overrun = Number(limit.actualValue) - Number(limit.limit);

  if (!hasReadings(limit.history, limit.periodStart)) {
    return (
      <div className='flex min-w-0 flex-col gap-2'>
        <p className='text-muted-foreground text-sm tabular-nums'>
          – / {Number(limit.limit).toLocaleString()} {limit.resource.unit}
        </p>
        <p className='text-muted-foreground text-xs'>No readings this {limit.period.toLowerCase()}</p>
      </div>
    );
  }

  return (
    <div className='flex min-w-0 flex-col gap-2'>
      <p className='text-sm tabular-nums'>
        <span className='font-medium'>{Number(limit.actualValue).toLocaleString()}</span>
        <span className='text-muted-foreground'>
          {' '}
          / {Number(limit.limit).toLocaleString()} {limit.resource.unit}
        </span>
      </p>
      <LimitProgress
        isReached={limit.active && limit.isExceeded}
        label={`${limit.name} utilization`}
        percentage={percentage}
      />
      <p className='text-muted-foreground text-xs tabular-nums'>
        {overrun > 0
          ? `${overrun.toLocaleString()} ${limit.resource.unit} over`
          : `${percentage.toLocaleString()}% used · ${Number(limit.remainingValue).toLocaleString()} remaining`}
      </p>
    </div>
  );
}

function RoomUsages({ limit: { active, name, periodStart, resource, rooms } }: LimitDetailsProps) {
  return (
    <ul aria-label={`Rooms of ${name}`} className='flex flex-col gap-3 border-l pl-3'>
      {rooms.map(({ actualValue, history, isExceeded, limit, room, utilizationPercentage }) => (
        <li key={room} className='flex min-w-0 flex-col gap-1.5'>
          <p className='flex justify-between gap-3 text-xs tabular-nums'>
            <span className='truncate' title={room}>
              {room}
            </span>
            <span className='text-muted-foreground shrink-0'>
              <span className='text-foreground font-medium'>
                {hasReadings(history, periodStart) ? Number(actualValue).toLocaleString() : '–'}
              </span>{' '}
              / {Number(limit).toLocaleString()} {resource.unit}
            </span>
          </p>
          <LimitProgress
            isReached={active && isExceeded}
            label={`${name} utilization in ${room}`}
            percentage={Number(utilizationPercentage)}
          />
        </li>
      ))}
    </ul>
  );
}

interface LimitProgressProps {
  isReached: boolean;
  label: string;
  percentage: number;
}

function LimitProgress({ isReached, label, percentage }: LimitProgressProps) {
  return (
    <Progress
      aria-label={label}
      value={Math.min(100, Math.max(0, percentage))}
      className={cn(isReached && '[&_[data-slot=progress-indicator]]:bg-destructive')}
    />
  );
}

/** The history omits periods without readings; their consumption is unknown, not zero. */
function hasReadings(history: Limit['history'], periodStart: string) {
  return history.some((period) => period.periodStart === periodStart);
}
