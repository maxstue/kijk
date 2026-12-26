import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { formatMonthYear, getMonthFromIndex, shiftMonth, toMonthStart } from '@/shared/utils/months';
import { worker } from '@/test/mocks/browser';
import { render } from '@/test/render-space';

import { Dashboard } from './dashboard';

const now = new Date();
const monthsAgo = (count: number) => shiftMonth(now.getFullYear(), now.getMonth() + 1, -count);

const meters = ['Gas', 'Water'].map((name) => ({
  id: `${name}-meter`,
  isArchived: false,
  name: null,
  resourceId: name,
  room: null,
}));
const entry = (name: string, count: number) => ({
  calculatedConsumption: 5,
  date: `${toMonthStart(monthsAgo(count).year, monthsAgo(count).month)}T00:00:00Z`,
  id: `${name}-${count}`,
  meter: { id: `${name}-meter`, name: null, room: null },
  resource: { color: '#3b82f6', icon: 'droplet', id: name, name, unit: 'm³' },
});

let client: QueryClient;

function signIn(permissions: string[]) {
  const spaces = ['space', 'other'].map((id) => ({ id, role: { permissions } }));
  client.setQueryData(queryKeys.users.me, { user: { id: 'user', spaces } });
}

interface Props {
  spaceId?: string;
}

function TestDashboard({ spaceId = 'space' }: Props) {
  return (
    <QueryClientProvider client={client}>
      <Dashboard
        month={9}
        spaceId={spaceId}
        view='consumption'
        year={2026}
        onChange={() => undefined}
        onResourceChange={() => undefined}
        onViewChange={() => undefined}
      />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  localStorage.clear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  signIn([SpacePermissions.consumptions.view, SpacePermissions.consumptions.record]);
  client.setQueryData(queryKeys.users.features, { finances: false });
  for (const spaceId of ['space', 'other']) {
    client.setQueryData(queryKeys.dashboard.consumptions(spaceId, 2026), []);
    client.setQueryData(queryKeys.dashboard.consumptions(spaceId, 2025), []);
    client.setQueryData(queryKeys.dashboard.limits(spaceId, 2026, 9), []);
    client.setQueryData(queryKeys.costs.all(spaceId), []);
    client.setQueryData(queryKeys.meters.all(spaceId), meters);
  }
  client.setQueryData(queryKeys.consumptions.by('space'), [entry('Gas', 2), entry('Water', 6)]);
});

afterEach(() => client.clear());

test('names the missing resources once and links to the readings of the last month', async () => {
  const screen = await render(<TestDashboard />);
  const hint = screen.getByRole('region', { name: 'Missing entries' });
  const { month, year } = monthsAgo(1);
  await expect.element(hint.getByText(`${formatMonthYear(year, month)} is missing: Gas, Water`)).toBeVisible();
  await expect
    .element(hint.getByRole('button', { name: 'Add missing entries' }))
    .toHaveAttribute(
      'href',
      `/space/consumptions/readings?meter=Gas-meter&month=${getMonthFromIndex(month - 1)}&year=${year}`,
    );

  client.setQueryData(queryKeys.consumptions.by('space'), [entry('Gas', 1), entry('Water', 1)]);
  await expect.element(hint).not.toBeInTheDocument();
});

test('members who cannot record neither see nor request missing entries', async () => {
  signIn([SpacePermissions.consumptions.view]);
  client.removeQueries({ queryKey: queryKeys.meters.all('space') });
  const screen = await render(<TestDashboard />);
  await expect.element(screen.getByRole('region', { name: 'Limits' })).toBeVisible();
  await expect.element(screen.getByRole('region', { name: 'Missing entries' })).not.toBeInTheDocument();
  expect(client.getQueryState(queryKeys.meters.all('space'))).toMatchObject({ fetchStatus: 'idle', status: 'pending' });
});

test('never shows the entries of the previous space', async () => {
  const requested = Promise.withResolvers<void>();
  const released = Promise.withResolvers<void>();
  worker.use(
    http.get('*/api/spaces/other/consumptions', async () => {
      requested.resolve();
      await released.promise;
      return HttpResponse.json([entry('Water', 2)]);
    }),
  );
  const screen = await render(<TestDashboard />);
  const hint = screen.getByRole('region', { name: 'Missing entries' });
  await expect.element(hint).toBeVisible();

  await screen.rerender(<TestDashboard spaceId='other' />);
  await requested.promise;
  await expect.element(hint).not.toBeInTheDocument();
  released.resolve();
  await expect.element(hint.getByText(/is missing: Water$/)).toBeVisible();
});
