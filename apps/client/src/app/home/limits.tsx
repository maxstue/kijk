import * as dashboardOptions from '@kijk/api/dashboard/options';
import type { DashboardLimit } from '@kijk/api/dashboard/types';
import { Card, CardHeader, CardTitle, CardDescription } from '@kijk/ui/components/card';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';

import { useSpacePermission } from '@/shared/hooks/use-space-permission';

import { DashboardSectionContent } from './section-content';
import { ThresholdItem } from './threshold-item';

interface Props {
  spaceId: string;
  year: number;
  month: number;
}

/** Every limit that is reached in the period of the month, and the ones closest to it. */
export function Limits({ spaceId, year, month }: Props) {
  const query = useQuery(dashboardOptions.limitsQueryOptions(spaceId, year, month));
  const canView = useSpacePermission('limits:view');
  const limits = query.data ?? [];

  return (
    <Card role='region' aria-label='Limits' aria-busy={query.isPlaceholderData} className='min-w-0 gap-4 shadow-xs'>
      <CardHeader className='min-h-16'>
        <CardTitle>Limits</CardTitle>
        <CardDescription>Consumption limits at 80% or above.</CardDescription>
      </CardHeader>
      <DashboardSectionContent
        size='list'
        pending={query.isPending}
        error={query.isError}
        retry={() => void query.refetch()}
      >
        {limits.length === 0 ? (
          <p className='text-muted-foreground'>No limits close to their threshold.</p>
        ) : (
          limits.map((item) => (
            <ThresholdItem
              key={item.id}
              name={item.name ?? ''}
              period={formatLongerPeriod(item)}
              actual={Number(item.actualValue)}
              threshold={Number(item.threshold)}
              unit={item.unit ?? ''}
              percentage={item.percentage == null ? null : Number(item.percentage)}
              remaining={Number(item.remaining)}
              overrun={Number(item.overrun)}
            />
          ))
        )}
        {canView && (
          <Link
            className='text-muted-foreground hover:text-foreground text-sm font-medium transition-colors'
            to='/$spaceId/consumptions/limits'
            params={{ spaceId }}
          >
            View all limits
          </Link>
        )}
      </DashboardSectionContent>
    </Card>
  );
}

/** Names the period of a limit that covers more than the selected month. */
function formatLongerPeriod({ period, periodStart }: Pick<DashboardLimit, 'period' | 'periodStart'>) {
  const start = new Date(periodStart);
  const year = start.getUTCFullYear();
  switch (period) {
    case 'Month':
      return undefined;
    case 'Quarter':
      return `Q${Math.floor(start.getUTCMonth() / 3) + 1} ${year}`;
    case 'Year':
      return String(year);
  }
}
