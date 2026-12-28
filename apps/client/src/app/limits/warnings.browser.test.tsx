import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Toaster } from '@kijk/ui/components/toaster';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, test } from 'vite-plus/test';

import { listPage } from '@/test/list-page';
import { render } from '@/test/render-space';

import { LimitWarnings } from './warnings';

const reachedBefore = {
  active: true,
  actualValue: 97,
  id: 'yearly',
  isExceeded: true,
  limit: 90,
  name: 'Water a year',
  period: 'Year',
  resource: { unit: 'l' },
  rooms: [],
};
const monthly = { ...reachedBefore, actualValue: 80, id: 'monthly', isExceeded: false, name: 'Water', period: 'Month' };

test('only warns about a limit that is reached after an entry', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(queryKeys.users.me, {
    user: { spaces: [{ id: 'space', role: { permissions: [SpacePermissions.limits.view] } }] },
  });
  client.setQueryData(queryKeys.limits.list('space'), listPage([reachedBefore, monthly]));
  const screen = await render(
    <QueryClientProvider client={client}>
      <LimitWarnings />
      <Toaster />
    </QueryClientProvider>,
  );

  client.setQueryData(
    queryKeys.limits.list('space'),
    listPage([reachedBefore, { ...monthly, actualValue: 95, isExceeded: true }]),
  );

  await expect.element(screen.getByText('Water has been reached', { exact: true })).toBeVisible();
  await expect.element(screen.getByText('95 of 90 l used this month.')).toBeVisible();
  await expect.element(screen.getByText('Water a year has been reached')).not.toBeInTheDocument();
});
