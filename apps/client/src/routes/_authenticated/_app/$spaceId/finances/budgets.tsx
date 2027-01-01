import * as budgetsOptions from '@kijk/api/budgets/options';
import * as categoriesOptions from '@kijk/api/categories/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@kijk/ui/components/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@kijk/ui/components/tabs';
import { Toggle } from '@kijk/ui/components/toggle';
import { createFileRoute } from '@tanstack/react-router';
import { zodValidator } from '@tanstack/zod-adapter';
import { Plus } from 'lucide-react';
import { Suspense, lazy, useState } from 'react';
import { z } from 'zod';

import { CreateBudgetForm } from '@/app/budgets/create-form';
import { BudgetOverview } from '@/app/budgets/overview';
import { useBudgetAdjustments } from '@/app/budgets/use-adjustments';
import { RouteError } from '@/shared/components/errors/route-error';
import { MonthSwitcher } from '@/shared/components/month-switcher';
import { PageToolbarControls, PageToolbarActions, PageToolbar } from '@/shared/components/page-toolbar';
import { Loader } from '@/shared/components/ui/loaders/loader';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';

// Loaded on demand when viewing category spending.
const BudgetStatistics = lazy(() =>
  import('@/app/budgets/statistics').then((module) => ({ default: module.BudgetStatistics })),
);

const searchSchema = z.object({
  view: z.enum(['budgets', 'spending']).default('budgets'),
  month: z
    .number()
    .int()
    .min(1)
    .max(12)
    .default(new Date().getMonth() + 1),
  year: z.number().int().min(2000).max(9999).default(new Date().getFullYear()),
});

/** Budget evaluation of the month in the search params. */
export const Route = createFileRoute('/_authenticated/_app/$spaceId/finances/budgets')({
  validateSearch: zodValidator(searchSchema),
  component: BudgetsPage,
  errorComponent: RouteError,
  loaderDeps: ({ search: { month, year } }) => ({ month, year }),
  loader: async ({ params: { spaceId }, context: { queryClient }, deps }) => {
    await Promise.all([
      queryClient.query({
        ...budgetsOptions.overviewQueryOptions(spaceId, deps.year, deps.month),
        staleTime: 'static',
      }),
      queryClient.query({ ...categoriesOptions.listQueryOptions(spaceId), staleTime: 'static' }),
    ]);
  },
  head: () => ({ meta: [{ title: 'Budgets' }] }),
  pendingComponent: () => <Loader className='h-6 w-6' />,
});

function BudgetsPage() {
  const { month, year } = Route.useSearch();
  const spaceId = useSpaceId();
  const navigate = Route.useNavigate();
  return (
    <PageToolbar
      data-guide='budgets'
      className='gap-y-6 sm:pt-6 [@media(max-height:500px)_and_(orientation:landscape)]:gap-y-2 [@media(max-height:500px)_and_(orientation:landscape)]:pt-0'
    >
      <PageToolbarControls>
        <MonthSwitcher
          month={month}
          year={year}
          onChange={(monthSearch) => navigate({ search: (previous) => ({ ...previous, ...monthSearch }) })}
        />
      </PageToolbarControls>
      <BudgetMonth key={`${spaceId}-${year}-${month}`} />
    </PageToolbar>
  );
}

function BudgetMonth() {
  const { month, view, year } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { drafts, adjust } = useBudgetAdjustments(year, month);
  const canRecord = useSpacePermission(SpacePermissions.finances.record);
  const [adjusting, setAdjusting] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);

  return (
    <>
      <PageToolbarActions>
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger
            render={
              <Button
                disabled={!canRecord}
                title={canRecord ? undefined : 'Your role in this space does not allow planning budgets'}
              />
            }
          >
            <Plus aria-hidden /> Set budget
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Set budget</DialogTitle>
              <DialogDescription>Choose an expense category and its monthly amount.</DialogDescription>
            </DialogHeader>
            <CreateBudgetForm drafts={drafts} month={month} year={year} onClose={() => setShowCreateDialog(false)} />
          </DialogContent>
        </Dialog>
      </PageToolbarActions>
      <Tabs
        className='col-span-full min-w-0 gap-6 [@media(max-height:500px)_and_(orientation:landscape)]:gap-2'
        value={view}
        onValueChange={(value) => {
          if (value === 'budgets' || value === 'spending') {
            void navigate({ search: (previous) => ({ ...previous, view: value }) });
          }
        }}
      >
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <TabsList aria-label='Budget views'>
            <TabsTrigger value='budgets'>Budgets</TabsTrigger>
            <TabsTrigger value='spending'>Category spending</TabsTrigger>
          </TabsList>
          {canRecord && view === 'budgets' && (
            <Toggle pressed={adjusting} onPressedChange={setAdjusting} variant='outline' size='sm'>
              Quick adjust
            </Toggle>
          )}
        </div>
        <TabsContent value='budgets'>
          <BudgetOverview adjusting={adjusting} drafts={drafts} onAdjust={adjust} month={month} year={year} />
        </TabsContent>
        <TabsContent className='space-y-6' value='spending'>
          <BudgetOverview drafts={drafts} onAdjust={adjust} month={month} view='spending' year={year} />
          <Suspense fallback={<Loader className='h-6 w-6' />}>
            <BudgetStatistics month={month} year={year} />
          </Suspense>
        </TabsContent>
      </Tabs>
    </>
  );
}
