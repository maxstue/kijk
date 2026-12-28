import * as importsOptions from '@kijk/api/imports/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import * as usersOptions from '@kijk/api/users/options';
import { Button } from '@kijk/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link, stripSearchParams } from '@tanstack/react-router';
import { MoreHorizontal, Plus, Settings } from 'lucide-react';
import { z } from 'zod';

import { importStatusLabels } from '@/app/imports/constants';
import { ImportList } from '@/app/imports/import-list';
import { RouteError } from '@/shared/components/errors/route-error';
import { PageActionLabel, PageToolbarActions, PageToolbar } from '@/shared/components/page-toolbar';
import { Loader } from '@/shared/components/ui/loaders/loader';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { listSearchSchema } from '@/shared/lib/list-search';
import { tablePageSize } from '@/shared/lib/table-query';

/** Import history with entry points for the wizard and space settings. */
export const Route = createFileRoute('/_authenticated/_app/$spaceId/finances/imports/')({
  validateSearch: listSearchSchema.extend({
    status: z
      .enum(
        Object.keys(importStatusLabels) as [keyof typeof importStatusLabels, ...Array<keyof typeof importStatusLabels>],
      )
      .optional()
      .catch(undefined),
    accountId: z.uuid().optional().catch(undefined),
    sort: z.enum(['CreatedAt', 'FileName', 'Account']).default('CreatedAt').catch('CreatedAt'),
    descending: z.boolean().default(true).catch(true),
  }),
  search: { middlewares: [stripSearchParams({ page: 1, search: '', sort: 'CreatedAt', descending: true })] },
  loaderDeps: ({ search }) => search,
  loader: async ({ params: { spaceId }, context: { queryClient }, deps }) => {
    await queryClient.query({
      ...importsOptions.listQueryOptions(spaceId, { ...deps, pageSize: tablePageSize }),
      staleTime: 'static',
    });
  },
  component: ImportsPage,
  errorComponent: RouteError,
  head: () => ({ meta: [{ title: 'Imports' }] }),
  pendingComponent: () => <Loader className='h-6 w-6' />,
});

function ImportsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const spaceId = useSpaceId();
  const canImport = useSpacePermission(SpacePermissions.finances.import);
  const { data } = useSuspenseQuery(usersOptions.meQueryOptions());
  const activeSpace = data.user?.spaces?.find((space) => space.id === spaceId);

  return (
    <div data-guide='imports' className='space-y-6 sm:pt-6'>
      <PageToolbar>
        <PageToolbarActions>
          <>
            {activeSpace && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button aria-label='More actions' title='More actions' size='icon' variant='outline' />}
                >
                  <MoreHorizontal />
                </DropdownMenuTrigger>
                <DropdownMenuContent align='end' className='w-52'>
                  <DropdownMenuItem
                    render={<Link to='/settings/spaces/$spaceId/imports' params={{ spaceId: activeSpace.id }} />}
                  >
                    <Settings /> Household settings
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {canImport && (
              <Button
                render={<Link params={{ spaceId: spaceId }} to='/$spaceId/finances/imports/new' />}
                nativeButton={false}
              >
                <Plus /> <PageActionLabel>New import</PageActionLabel>
              </Button>
            )}
          </>
        </PageToolbarActions>
      </PageToolbar>
      <ImportList
        query={{ ...search, pageSize: tablePageSize }}
        onQueryChange={({ pageSize: _pageSize, ...query }) =>
          void navigate({ search: { ...search, ...query }, replace: query.search !== search.search })
        }
      />
    </div>
  );
}
