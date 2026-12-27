import * as limitsOptions from '@kijk/api/limits/options';
import type { LimitSort, LimitsQuery } from '@kijk/api/limits/types';
import * as resourcesOptions from '@kijk/api/resources/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { Card, CardContent } from '@kijk/ui/components/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@kijk/ui/components/dialog';
import { ToggleGroup, ToggleGroupItem } from '@kijk/ui/components/toggle-group';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { CalendarDays, Gauge, HousePlug, LayoutGrid, List } from 'lucide-react';
import { useState } from 'react';

import { FilterMenu } from '@/shared/components/filter-menu';
import { ListPagination } from '@/shared/components/list-pagination';
import type { ListOption } from '@/shared/components/list-sort';
import { ListSort } from '@/shared/components/list-sort';
import { PageAddButton } from '@/shared/components/page-header';
import { PageToolbar, PageToolbarActions, PageToolbarControls } from '@/shared/components/page-toolbar';
import { ResourceIcon } from '@/shared/components/resource-icon';
import { SearchInput } from '@/shared/components/search-input';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';

import { LimitDialogs } from './actions';
import { LimitForm } from './form';
import { periods } from './schemas';
import type { LimitSelection, LimitsView } from './types';
import { LimitsGrid, LimitsList } from './views';

const limitSortOptions = [
  { value: 'Resource', label: 'Resource' },
  { value: 'Name', label: 'Name' },
  { value: 'Period', label: 'Period' },
] as const satisfies ReadonlyArray<ListOption<LimitSort>>;

interface Props {
  view: LimitsView;
  query: LimitsQuery;
  onQueryChange: (query: LimitsQuery) => void;
  onViewChange: (view: LimitsView) => void;
}

/** One query and stable dialog ownership shared by both presentations. */
export function LimitsSection({ view, onViewChange, query, onQueryChange }: Props) {
  const spaceId = useSpaceId();
  const canPlan = useSpacePermission(SpacePermissions.limits.plan);
  const { data, isPending, isFetching, isError, refetch } = useQuery(limitsOptions.listQueryOptions(spaceId, query));
  const { data: resources } = useSuspenseQuery(resourcesOptions.listQueryOptions(spaceId));
  const update = (change: Partial<LimitsQuery>) => onQueryChange({ ...query, ...change, page: 1 });
  const limits = data?.items ?? [];
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selection, setSelection] = useState<LimitSelection | null>(null);
  const selectedLimit = limits.find((limit) => limit.id === selection?.id);
  const limitsView =
    view === 'list' ? (
      <LimitsList limits={limits} canPlan={canPlan} onAction={setSelection} />
    ) : (
      <LimitsGrid limits={limits} canPlan={canPlan} onAction={setSelection} />
    );

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <PageToolbar>
        <PageToolbarControls>
          <SearchInput
            value={query.search ?? ''}
            aria-label='Search limits'
            placeholder='Search limit or resource…'
            onSearch={(search) => update({ search })}
          />
          <ListSort value={query.sort ?? 'Resource'} options={limitSortOptions} onChange={(sort) => update({ sort })} />
          <ToggleGroup
            aria-label='Limits view'
            variant='outline'
            size='sm'
            spacing={0}
            value={[view]}
            onValueChange={(values) => {
              const nextView = values[0];
              if (nextView === 'list' || nextView === 'cards') {
                onViewChange(nextView);
              }
            }}
          >
            <ToggleGroupItem value='list' aria-label='List view'>
              <List data-icon='inline-start' /> List
            </ToggleGroupItem>
            <ToggleGroupItem value='cards' aria-label='Card view'>
              <LayoutGrid data-icon='inline-start' /> Cards
            </ToggleGroupItem>
          </ToggleGroup>
          <FilterMenu
            filters={[
              {
                icon: HousePlug,
                label: 'Resource',
                options: resources.items.map(({ color, icon, id, name }) => ({
                  icon: <ResourceIcon color={color} name={icon} />,
                  label: name,
                  value: id,
                })),
                value: query.resourceId,
                onChange: (resourceId) => update({ resourceId }),
              },
              {
                icon: CalendarDays,
                label: 'Period',
                options: periods.map((value) => ({ label: value, value })),
                value: query.period,
                onChange: (value) => update({ period: periods.find((period) => period === value) }),
              },
            ]}
          />
        </PageToolbarControls>
        <PageToolbarActions>
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger
              render={
                <PageAddButton
                  disabled={!canPlan}
                  title={canPlan ? undefined : 'Your role in this space does not allow planning limits'}
                />
              }
            >
              Add limit
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create consumption limit</DialogTitle>
                <DialogDescription>
                  Choose a resource or one of its rooms, a period and the maximum consumption.
                </DialogDescription>
              </DialogHeader>
              <LimitForm onClose={() => setShowCreateDialog(false)} />
            </DialogContent>
          </Dialog>
        </PageToolbarActions>
      </PageToolbar>
      {isPending && <output>Loading limits…</output>}
      {isError && (
        <div role='alert'>
          Limits could not be loaded.{' '}
          <Button variant='outline' onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )}
      <div className='min-w-0' aria-busy={isFetching}>
        {data && limits.length === 0 ? (
          <Card className='border-dashed'>
            <CardContent className='flex flex-col items-center gap-2 py-12 text-center'>
              <Gauge className='text-muted-foreground size-8' />
              <p className='font-medium'>No matching consumption limits</p>
              <p className='text-muted-foreground text-sm'>
                {query.search || query.resourceId || query.period
                  ? 'Try another search or clear the filters.'
                  : 'Create a limit to start monitoring usage in this space.'}
              </p>
            </CardContent>
          </Card>
        ) : (
          limitsView
        )}
      </div>
      {data && (
        <ListPagination {...data} isFetching={isFetching} onPageChange={(page) => onQueryChange({ ...query, page })} />
      )}
      <LimitDialogs limit={selectedLimit} selection={selection} onClose={() => setSelection(null)} />
    </div>
  );
}
