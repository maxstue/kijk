import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { render } from '@/test/render-space';

import { MissingEntries } from './missing-entries';

const queryKey = queryKeys.dashboard.missingEntries('space');
let client: QueryClient;

function signIn(permissions: string[]) {
  client.setQueryData(queryKeys.users.me, { user: { id: 'user', spaces: [{ id: 'space', role: { permissions } }] } });
}

const renderHint = () =>
  render(
    <QueryClientProvider client={client}>
      <MissingEntries spaceId='space' />
    </QueryClientProvider>,
  );

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  signIn([SpacePermissions.consumptions.record]);
});

afterEach(() => client.clear());

test('names every resource once and links to the readings until nothing is missing', async () => {
  const meters = [
    { id: 'gas', resourceName: 'Gas' },
    { id: 'cold', resourceName: 'Water' },
    { id: 'warm', resourceName: 'Water' },
  ];
  client.setQueryData(queryKey, { meters, month: 11, year: 2026 });
  const screen = await renderHint();
  const hint = screen.getByRole('region', { name: 'Missing entries' });
  await expect.element(hint.getByText('November 2026 is missing: Gas, Water', { exact: true })).toBeVisible();
  await expect
    .element(hint.getByRole('button', { name: 'Add missing entries' }))
    .toHaveAttribute('href', '/space/consumptions/readings?meter=gas&month=november&year=2026');

  client.setQueryData(queryKey, { meters: [], month: 11, year: 2026 });
  await expect.element(hint).not.toBeInTheDocument();
});

test('is not requested for members who cannot record', async () => {
  signIn([SpacePermissions.consumptions.view]);
  await renderHint();
  await expect.poll(() => client.getQueryState(queryKey)).toMatchObject({ fetchStatus: 'idle', status: 'pending' });
});
