import * as spacesOptions from '@kijk/api/spaces/options';
import * as todosOptions from '@kijk/api/todos/options';
import { createFileRoute, stripSearchParams } from '@tanstack/react-router';
import { z } from 'zod';

import { getWeek } from '@/app/todos/helpers';
import { TodosSection } from '@/app/todos/section';
import { RouteError } from '@/shared/components/errors/route-error';
import { Loader } from '@/shared/components/ui/loaders/loader';
import { getToday } from '@/shared/utils/days';

/** `/todos`: household todos of the active space. */
export const Route = createFileRoute('/_authenticated/_app/$spaceId/todos')({
  validateSearch: z.object({
    person: z.uuid().optional().catch(undefined),
    view: z.enum(['week', 'list']).default('week').catch('week'),
    week: z.iso.date().optional().catch(undefined),
  }),
  search: { middlewares: [stripSearchParams({ view: 'week' })] },
  loaderDeps: ({ search }) => search,
  loader: async ({ params: { spaceId }, context: { queryClient }, deps: { person: personId, view, week } }) => {
    const today = getToday();
    const days = getWeek(week ?? today);
    // The page itself shows when the todos cannot be loaded.
    void (view === 'week'
      ? queryClient.prefetchQuery(
          todosOptions.planQueryOptions(spaceId, { end: days[6], personId, start: days[0], today }),
        )
      : queryClient.prefetchQuery(todosOptions.listQueryOptions(spaceId, { personId, today })));
    await queryClient.query({ ...spacesOptions.membersQueryOptions(spaceId), staleTime: 'static' });
  },
  component: TodosPage,
  errorComponent: RouteError,
  head: () => ({ meta: [{ title: 'Todos' }] }),
  pendingComponent: () => <Loader className='h-6 w-6' />,
});

function TodosPage() {
  const navigate = Route.useNavigate();
  return (
    <div className='sm:pt-6'>
      <TodosSection
        {...Route.useSearch()}
        onChange={(change) => void navigate({ search: (previous) => ({ ...previous, ...change }) })}
      />
    </div>
  );
}
