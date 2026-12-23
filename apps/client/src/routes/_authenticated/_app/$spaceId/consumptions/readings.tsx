import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as metersOptions from '@kijk/api/meters/options';
import * as resourcesOptions from '@kijk/api/resources/options';
import { createFileRoute } from '@tanstack/react-router';
import { zodValidator } from '@tanstack/zod-adapter';
import { useState } from 'react';
import { z } from 'zod';

import { getEntryDate } from '@/app/consumptions/helpers';
import { ReadingsForm } from '@/app/consumptions/readings-form';
import { RouteError } from '@/shared/components/errors/route-error';
import { PageHeader, PageHeaderContent, PageHeaderDescription, PageHeaderTitle } from '@/shared/components/page-header';
import { Loader } from '@/shared/components/ui/loaders/loader';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { getMonthFromDate, monthSchema } from '@/shared/utils/months';

const searchSchema = z.object({
  month: monthSchema.default(getMonthFromDate(new Date())),
  year: z.number().default(new Date().getFullYear()),
});

/** `/consumptions/readings`: enter the readings of all meters for the month in the search params. */
export const Route = createFileRoute('/_authenticated/_app/$spaceId/consumptions/readings')({
  validateSearch: zodValidator(searchSchema),
  loader: async ({ params: { spaceId }, context: { queryClient } }) => {
    await Promise.all([
      queryClient.query({ ...consumptionsOptions.listQueryOptions(spaceId), staleTime: 'static' }),
      queryClient.query({ ...metersOptions.listQueryOptions(spaceId), staleTime: 'static' }),
      queryClient.query({ ...resourcesOptions.listQueryOptions(spaceId), staleTime: 'static' }),
    ]);
  },
  component: ReadingsPage,
  errorComponent: RouteError,
  head: () => ({ meta: [{ title: 'Enter readings' }] }),
  pendingComponent: () => <Loader className='h-6 w-6' />,
});

function ReadingsPage() {
  const spaceId = useSpaceId();
  const { month, year } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [initialDate] = useState(() => getEntryDate(year, month));

  return (
    <div className='max-w-3xl space-y-6 pt-6'>
      <PageHeader>
        <PageHeaderContent>
          <PageHeaderTitle>Enter readings</PageHeaderTitle>
          <PageHeaderDescription>All your meters on one page. Fill in the ones you read.</PageHeaderDescription>
        </PageHeaderContent>
      </PageHeader>
      <ReadingsForm
        initialDate={initialDate}
        onSaved={(date) =>
          void navigate({
            params: { spaceId },
            search: { month: getMonthFromDate(date), year: date.getFullYear() },
            to: '/$spaceId/consumptions',
          })
        }
      />
    </div>
  );
}
