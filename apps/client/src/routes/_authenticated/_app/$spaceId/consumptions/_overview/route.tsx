import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as limitsOptions from '@kijk/api/limits/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { Skeleton } from '@kijk/ui/components/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@kijk/ui/components/tabs';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, Outlet, createFileRoute } from '@tanstack/react-router';
import { zodValidator } from '@tanstack/zod-adapter';
import { Plus } from 'lucide-react';
import { Suspense } from 'react';
import { z } from 'zod';

import { ConsumptionAnnualView } from '@/app/consumptions/annual-view';
import { ConsumptionExportMenuItem } from '@/app/consumptions/export-menu-item';
import { ConsumptionMonthNav } from '@/app/consumptions/month-nav';
import { ConsumptionMonthView } from '@/app/consumptions/month-view';
import { ConsumptionMoreActions } from '@/app/consumptions/more-actions';
import { ConsumptionYearSwitcher } from '@/app/consumptions/year-switcher';
import { LimitWarnings } from '@/app/limits/warnings';
import { ListFilter } from '@/shared/components/list-filter';
import { NotFound } from '@/shared/components/not-found';
import { PageToolbarControls, PageToolbarActions, PageToolbar } from '@/shared/components/page-toolbar';
import { Loader } from '@/shared/components/ui/loaders/loader';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { getMonthFromDate, monthSchema } from '@/shared/utils/months';

const searchSchema = z.object({
  resourceId: z.string().max(100).optional().catch(undefined),
  month: monthSchema.default(getMonthFromDate(new Date())),
  view: z.enum(['month', 'year']).default('month'),
  year: z.number().default(new Date().getFullYear()),
});

/** `/consumptions`: consumptions of the year/month in the search params, with statistics. */
export const Route = createFileRoute('/_authenticated/_app/$spaceId/consumptions/_overview')({
  validateSearch: zodValidator(searchSchema),
  component: UsagePage,
  loaderDeps: ({ search: { month, view, year } }) => ({ month, view, year }),
  loader: async ({ params: { spaceId }, context: { queryClient }, deps }) => {
    void queryClient.prefetchQuery(consumptionsOptions.yearsQueryOptions(spaceId));
    await Promise.all([
      queryClient.query({
        ...consumptionsOptions.listQueryOptions(spaceId, deps.year, deps.view === 'month' ? deps.month : undefined),
        staleTime: 'static',
      }),
      queryClient.query({ ...consumptionsOptions.listQueryOptions(spaceId, deps.year), staleTime: 'static' }),
      // For the comparison with the previous year in both views.
      queryClient.query({ ...consumptionsOptions.listQueryOptions(spaceId, deps.year - 1), staleTime: 'static' }),
      queryClient.query({ ...limitsOptions.listQueryOptions(spaceId), staleTime: 'static' }),
      deps.view === 'month' &&
        queryClient.query({
          ...consumptionsOptions.statisticsQueryOptions(spaceId, deps.year, deps.month),
          staleTime: 'static',
        }),
    ]);
  },
  notFoundComponent: NotFound,
  pendingComponent: () => <Loader className='h-6 w-6' />,
  head: () => ({ meta: [{ title: 'Consumptions' }] }),
});

function UsagePage() {
  const spaceId = useSpaceId();
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const { month, view, year, resourceId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(
    consumptionsOptions.listQueryOptions(spaceId, year, view === 'month' ? month : undefined),
  );
  const { data: yearlyConsumptions } = useSuspenseQuery(consumptionsOptions.listQueryOptions(spaceId, year));
  const { data: previousYear } = useSuspenseQuery(consumptionsOptions.listQueryOptions(spaceId, year - 1));

  const resources = [...new Map(yearlyConsumptions.map(({ resource }) => [resource.id, resource])).values()].toSorted(
    (left, right) => left.name.localeCompare(right.name),
  );
  // A resource from another year or a deleted one would hide everything.
  const selectedResourceId = resources.find((resource) => resource.id === resourceId)?.id;
  const consumptions = selectedResourceId ? data.filter((item) => item.resource.id === selectedResourceId) : data;

  return (
    <div data-guide='consumptions' className='space-y-6 pt-6'>
      <PageToolbar>
        <PageToolbarControls data-guide='consumption-period'>
          <Tabs
            value={view}
            onValueChange={(nextView) =>
              navigate({ search: (previous) => ({ ...previous, view: nextView as 'month' | 'year' }) })
            }
          >
            <TabsList>
              <TabsTrigger value='month'>Month</TabsTrigger>
              <TabsTrigger value='year'>Year</TabsTrigger>
            </TabsList>
          </Tabs>
          <Suspense fallback={<Skeleton className='h-9 w-52' />}>
            {view === 'month' ? <ConsumptionMonthNav /> : <ConsumptionYearSwitcher />}
          </Suspense>
          {resources.length > 1 ? (
            <ListFilter
              label='Resources'
              options={resources.map((resource) => ({ label: resource.name, value: resource.id }))}
              value={selectedResourceId}
              onChange={(value) => void navigate({ search: (previous) => ({ ...previous, resourceId: value }) })}
            />
          ) : null}
        </PageToolbarControls>
        <PageToolbarActions>
          <ConsumptionMoreActions consumptions={yearlyConsumptions}>
            {view === 'month' && data.length > 0 ? <ConsumptionExportMenuItem month={month} year={year} /> : null}
          </ConsumptionMoreActions>
          {canRecord ? (
            <Button
              data-guide='consumption-create'
              nativeButton={false}
              render={<Link params={{ spaceId }} search={{ month, year }} to='/$spaceId/consumptions/readings' />}
            >
              <Plus /> Enter readings
            </Button>
          ) : null}
        </PageToolbarActions>
      </PageToolbar>
      <LimitWarnings />
      {view === 'year' ? (
        <ConsumptionAnnualView consumptions={consumptions} previousYear={previousYear} year={year} />
      ) : (
        <ConsumptionMonthView
          consumptions={consumptions}
          month={month}
          previousYear={previousYear}
          resourceId={selectedResourceId}
          year={year}
        />
      )}
      <Outlet />
    </div>
  );
}
