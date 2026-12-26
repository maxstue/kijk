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
const label = (count: number) => formatMonthYear(monthsAgo(count).year, monthsAgo(count).month);
const link = (count: number) => `Add missing entries for ${label(count)}`;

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

test('names the missing resources per month and links to the readings of the month', async () => {
  const screen = await render(<TestDashboard />);
  const section = screen.getByRole('region', { name: 'Missing entries' });
  await expect.element(section.getByRole('listitem').first()).toHaveTextContent(`${label(1)}Gas, Water Add`);
  await expect.element(section.getByRole('listitem').nth(1)).toHaveTextContent(`${label(2)}Water Add`);
  expect(section.getByRole('listitem').elements()).toHaveLength(3);
  await expect.element(section.getByText('2 earlier months are missing as well.')).toBeVisible();

  const { month, year } = monthsAgo(1);
  await expect
    .element(section.getByRole('button', { name: link(1) }))
    .toHaveAttribute(
      'href',
      `/space/consumptions/readings?meter=Gas-meter&month=${getMonthFromIndex(month - 1)}&year=${year}`,
    );
});

test('disappears once everything is recorded, but keeps a dashboard without other sections from being empty', async () => {
  const screen = await render(<TestDashboard />);
  const section = screen.getByRole('region', { name: 'Missing entries' });
  await expect.element(section).toBeVisible();
  client.setQueryData(queryKeys.consumptions.by('space'), [entry('Gas', 1), entry('Water', 1)]);
  await expect.element(section).not.toBeInTheDocument();

  await screen.getByRole('button', { name: 'Customize dashboard' }).click();
  for (const name of ['Consumptions', 'Costs', 'Limits']) {
    await screen.getByRole('menuitemcheckbox', { name }).click();
  }
  await expect.element(screen.getByText('Everything is recorded.')).toBeVisible();
});

test('members who cannot record neither see nor request missing entries', async () => {
  signIn([SpacePermissions.consumptions.view]);
  client.removeQueries({ queryKey: queryKeys.meters.all('space') });
  const screen = await render(<TestDashboard />);
  await expect.element(screen.getByRole('region', { name: 'Limits' })).toBeVisible();
  await expect.element(screen.getByRole('region', { name: 'Missing entries' })).not.toBeInTheDocument();
  expect(client.getQueryState(queryKeys.meters.all('space'))).toBeUndefined();
});

test('never shows the entries of the previous space and recovers from a failed request', async () => {
  let respond = () => new HttpResponse(null, { status: 503 }) as Response;
  const requested = Promise.withResolvers<void>();
  const released = Promise.withResolvers<void>();
  worker.use(
    http.get('*/api/spaces/other/consumptions', async () => {
      requested.resolve();
      await released.promise;
      return respond();
    }),
  );
  const screen = await render(<TestDashboard />);
  const section = screen.getByRole('region', { name: 'Missing entries' });
  await expect.element(section).toBeVisible();

  await screen.rerender(<TestDashboard spaceId='other' />);
  await requested.promise;
  await expect.element(section).not.toBeInTheDocument();
  released.resolve();
  await expect.element(section.getByText('Could not load this section.')).toBeVisible();

  respond = () => HttpResponse.json([entry('Gas', 2)]);
  await section.getByRole('button', { name: 'Try again' }).click();
  await expect.element(section.getByRole('button', { name: link(1) })).toBeVisible();
});
