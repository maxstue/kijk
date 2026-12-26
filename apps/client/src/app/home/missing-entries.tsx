import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as metersOptions from '@kijk/api/meters/options';
import { Button } from '@kijk/ui/components/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@kijk/ui/components/card';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';

import { formatMonthYear, getMonthFromIndex } from '@/shared/utils/months';

import { findMissingMonths } from './missing-months';
import { DashboardSectionContent } from './section-content';

const SHOWN_MONTHS = 3;

interface Props {
  /** Whether the section stays when nothing is missing, because the dashboard would be empty without it. */
  isOnlySection: boolean;
  spaceId: string;
}

/** Past months whose readings are still missing, independent of the selected month; hidden when all are recorded. */
export function MissingEntries({ isOnlySection, spaceId }: Props) {
  // The latest entry of a meter can be from any year. The readings form needs the same data.
  const consumptions = useQuery(consumptionsOptions.listQueryOptions(spaceId));
  const meters = useQuery(metersOptions.listQueryOptions(spaceId));
  // After a space switch the placeholder still holds the entries of the previous space.
  const isPending = consumptions.isPending || consumptions.isPlaceholderData || meters.isPending;
  const isError = consumptions.isError || meters.isError;
  const missing = isPending || isError ? [] : findMissingMonths(consumptions.data, meters.data);
  const olderCount = Math.max(0, missing.length - SHOWN_MONTHS);

  if (missing.length === 0 && !isError && !isOnlySection) {
    return null;
  }

  return (
    <Card role='region' aria-label='Missing entries' className='min-w-0 gap-4 shadow-xs'>
      <CardHeader>
        <CardTitle>Missing entries</CardTitle>
        {missing.length > 0 ? (
          <CardDescription>
            Nothing is recorded for these months yet. An entry also covers the months before it.
          </CardDescription>
        ) : null}
      </CardHeader>
      <DashboardSectionContent
        size='finance'
        pending={isPending && !isError}
        error={isError}
        retry={() => {
          for (const query of [consumptions, meters]) {
            if (query.isError) {
              void query.refetch();
            }
          }
        }}
      >
        {missing.length === 0 ? (
          <p className='text-muted-foreground'>Everything is recorded.</p>
        ) : (
          <ul className='divide-y'>
            {missing.slice(0, SHOWN_MONTHS).map((item) => {
              const period = formatMonthYear(item.year, item.month);
              return (
                <li key={period} className='flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0'>
                  <div className='min-w-0'>
                    <p className='text-sm font-medium'>{period}</p>
                    <p className='text-muted-foreground text-sm'>{item.meters.map(({ label }) => label).join(', ')}</p>
                  </div>
                  <Button
                    aria-label={`Add missing entries for ${period}`}
                    nativeButton={false}
                    render={
                      <Link
                        params={{ spaceId }}
                        search={{ meter: item.meters[0].id, month: getMonthFromIndex(item.month - 1), year: item.year }}
                        to='/$spaceId/consumptions/readings'
                      />
                    }
                    size='sm'
                    variant='outline'
                  >
                    <PlusIcon /> Add
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        {olderCount > 0 ? (
          <p className='text-muted-foreground text-xs'>
            {olderCount === 1 ? '1 earlier month is' : `${olderCount} earlier months are`} missing as well.
          </p>
        ) : null}
      </DashboardSectionContent>
    </Card>
  );
}
