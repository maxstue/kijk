import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as costsOptions from '@kijk/api/costs/options';
import * as limitsOptions from '@kijk/api/limits/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { Skeleton } from '@kijk/ui/components/skeleton';
import { Switch } from '@kijk/ui/components/switch';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, Outlet, createFileRoute } from '@tanstack/react-router';
import { zodValidator } from '@tanstack/zod-adapter';
import { CalendarDays, CalendarRange, HousePlug, Plus } from 'lucide-react';
import { Suspense } from 'react';
import { z } from 'zod';

import { ConsumptionExportMenuItem } from '@/app/consumptions/export-menu-item';
import { getEntryMonth } from '@/app/consumptions/helpers';
import { ConsumptionMoreActions } from '@/app/consumptions/more-actions';
import { ConsumptionMonthNav } from '@/app/consumptions/overview/month-nav';
import { ConsumptionMonthView } from '@/app/consumptions/overview/month-view';
import { ConsumptionYearSwitcher } from '@/app/consumptions/overview/year-switcher';
import { createYearTable, isTotal } from '@/app/consumptions/overview/year-table';
import { ConsumptionYearView } from '@/app/consumptions/overview/year-view';
import { LimitWarnings } from '@/app/limits/warnings';
import { DisplayMenu, DisplayOption, DisplayViews } from '@/shared/components/display-menu';
import type { Filter } from '@/shared/components/filter-menu';
import { FilterMenu } from '@/shared/components/filter-menu';
import { NotFound } from '@/shared/components/not-found';
import { PageToolbarControls, PageToolbarActions, PageToolbar } from '@/shared/components/page-toolbar';
import { ResourceIcon } from '@/shared/components/resource-icon';
import { Loader } from '@/shared/components/ui/loaders/loader';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { getMonthFromDate, getMonthNumber, monthSchema } from '@/shared/utils/months';

const viewOptions = [
  { icon: CalendarDays, label: 'Month', value: 'month' },
  { icon: CalendarRange, label: 'Year', value: 'year' },
] as const;

const searchSchema = z.object({
  resourceId: z.string().max(100).optional().catch(undefined),
  month: monthSchema.default(getMonthFromDate(new Date())),
  /** Hides the single meters of the year table. */
  onlyTotals: z.boolean().optional().catch(undefined),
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
      queryClient.query({ ...consumptionsOptions.listQueryOptions(spaceId, deps.year), staleTime: 'static' }),
      queryClient.query({ ...limitsOptions.listQueryOptions(spaceId), staleTime: 'static' }),
      queryClient.query({ ...costsOptions.listQueryOptions(spaceId), staleTime: 'static' }),
      // Both views compare with the previous year.
      deps.view === 'year' &&
        queryClient.query({
          ...consumptionsOptions.listQueryOptions(spaceId, deps.year - 1),
          staleTime: 'static',
        }),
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
  const { month, onlyTotals, view, year, resourceId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: yearlyConsumptions } = useSuspenseQuery(consumptionsOptions.listQueryOptions(spaceId, year));

  const resources = [...new Map(yearlyConsumptions.map(({ resource }) => [resource.id, resource])).values()].toSorted(
    (left, right) => left.name.localeCompare(right.name),
  );
  // A resource from another year or a deleted one would hide everything.
  const selectedResourceId = resources.find((resource) => resource.id === resourceId)?.id;
  const monthlyConsumptions = yearlyConsumptions.filter((item) => getEntryMonth(item) === getMonthNumber(month));
  const consumptions = (view === 'month' ? monthlyConsumptions : yearlyConsumptions).filter(
    (item) => !selectedResourceId || item.resource.id === selectedResourceId,
  );
  const hasSingleMeters = view === 'year' && !createYearTable(consumptions, []).columns.every(isTotal);

  const filters: Filter[] = [];
  if (resources.length > 1) {
    filters.push({
      icon: HousePlug,
      label: 'Resource',
      options: resources.map(({ color, icon, id, name }) => ({
        icon: <ResourceIcon color={color} name={icon} />,
        label: name,
        value: id,
      })),
      value: selectedResourceId,
      onChange: (value) => void navigate({ search: (previous) => ({ ...previous, resourceId: value }) }),
    });
  }

  return (
    <div data-guide='consumptions' className='space-y-6 pt-6'>
      <PageToolbar>
        <PageToolbarControls data-guide='consumption-period'>
          <Suspense fallback={<Skeleton className='h-9 w-52' />}>
            {view === 'month' ? <ConsumptionMonthNav /> : <ConsumptionYearSwitcher />}
          </Suspense>
          <FilterMenu filters={filters} />
        </PageToolbarControls>
        <PageToolbarActions>
          <DisplayMenu>
            <DisplayViews
              label='Period'
              options={viewOptions}
              value={view}
              onChange={(value) => void navigate({ search: (previous) => ({ ...previous, view: value }) })}
            />
            {hasSingleMeters ? (
              <DisplayOption label='Only totals'>
                <Switch
                  checked={onlyTotals ?? false}
                  onCheckedChange={(checked) =>
                    void navigate({ search: (previous) => ({ ...previous, onlyTotals: checked || undefined }) })
                  }
                />
              </DisplayOption>
            ) : null}
          </DisplayMenu>
          <ConsumptionMoreActions>
            {view === 'month' && monthlyConsumptions.length > 0 ? (
              <ConsumptionExportMenuItem target={{ month, year }}>Export month as CSV</ConsumptionExportMenuItem>
            ) : null}
          </ConsumptionMoreActions>
          {canRecord ? (
            <Button
              data-guide='consumption-create'
              nativeButton={false}
              render={<Link params={{ spaceId }} search={{ month, year }} to='/$spaceId/consumptions/readings' />}
            >
              <Plus /> Add consumption
            </Button>
          ) : null}
        </PageToolbarActions>
      </PageToolbar>
      <LimitWarnings />
      {view === 'year' ? (
        <ConsumptionYearView
          consumptions={consumptions}
          onlyTotals={onlyTotals}
          resourceId={selectedResourceId}
          year={year}
        />
      ) : (
        <ConsumptionMonthView consumptions={consumptions} month={month} resourceId={selectedResourceId} year={year} />
      )}
      <Outlet />
    </div>
  );
}
