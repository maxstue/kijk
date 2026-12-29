import type { Cost } from '@kijk/api/costs/types';
import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { worker } from '@/test/mocks/browser';
import { render } from '@/test/render-space';

import { Dashboard } from './dashboard';

let client: QueryClient;

function cost(name: string, firstMonth: string, lastMonth: string, amount: number): Cost {
  return {
    amount,
    consumption: null,
    firstMonth: `${firstMonth}-01`,
    id: `${name}-${firstMonth}`,
    lastMonth: `${lastMonth}-01`,
    note: null,
    resource: { color: '#f59e0b', icon: 'zap', id: name, name, unit: 'kWh' },
  };
}

function signIn(permissions: string[]) {
  client.setQueryData(queryKeys.users.me, { user: { id: 'user', spaces: [{ id: 'space', role: { permissions } }] } });
}

function renderDashboard(view: 'consumption' | 'meter' = 'consumption') {
  return render(
    <QueryClientProvider client={client}>
      <Dashboard
        month={9}
        spaceId='space'
        view={view}
        year={2026}
        onChange={() => undefined}
        onResourceChange={() => undefined}
        onViewChange={() => undefined}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  signIn([SpacePermissions.consumptions.view]);
  client.setQueryData(queryKeys.users.features, { finances: false });
  client.setQueryData(queryKeys.dashboard.consumptions('space', 2026), [
    { month: 9, name: 'Electricity', resourceId: 'power', unit: 'kWh', value: 101, descriptions: [] },
  ]);
  client.setQueryData(queryKeys.dashboard.consumptions('space', 2025), []);
  client.setQueryData(queryKeys.dashboard.limits('space', 2026, 9), []);
  client.setQueryData(queryKeys.costs.all('space'), []);
});

afterEach(() => client.clear());

test('shows the costs of the month and year with their total', async () => {
  client.setQueryData(queryKeys.costs.all('space'), [
    cost('Electricity', '2026-09', '2026-09', 80),
    cost('Electricity', '2026-08', '2026-08', 70),
    cost('Water', '2026-01', '2026-12', 330),
    cost('Water', '2025-01', '2025-12', 300),
    cost('Gas', '2024-01', '2024-12', 900),
  ]);
  const screen = await renderDashboard();
  const row = (name: RegExp) =>
    screen.getByRole('region', { name: 'Costs' }).getByRole('row', { name }).element().textContent;

  await expect.element(screen.getByRole('region', { name: 'Costs' })).toBeVisible();
  expect(row(/^Electricity/)).toMatch(/80,00\s€150,00\s€2 of 12 months$/);
  // Without an amount for the water of this month there is no total.
  // A bill of several months has no amount for a single one, but can be compared with the previous year.
  expect(row(/^Water/)).toMatch(/In bill Jan\s–\sDec 2026330,00\s€\+10% vs\. 2025$/);
  expect(row(/^Total/)).toMatch(/–480,00\s€$/);
  await expect.element(screen.getByText('Gas')).not.toBeInTheDocument();
  await expect
    .element(screen.getByRole('link', { name: 'View all costs' }))
    .toHaveAttribute('href', '/space/consumptions?view=year&year=2026');
});

test('sums the month when every resource has a bill for it', async () => {
  client.setQueryData(queryKeys.costs.all('space'), [
    cost('Electricity', '2026-09', '2026-09', 80),
    cost('Water', '2026-09', '2026-09', 20.5),
  ]);
  const screen = await renderDashboard();
  await expect.element(screen.getByRole('row', { name: /^Total 100,50\s€ 100,50\s€$/ })).toBeVisible();
});

test('explains a year without costs and only offers adding them to members who may record', async () => {
  const screen = await renderDashboard();
  await expect.element(screen.getByText('No costs in 2026.')).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Add costs' })).not.toBeInTheDocument();
  signIn([SpacePermissions.consumptions.view, SpacePermissions.consumptions.record]);
  await expect
    .element(screen.getByRole('button', { name: 'Add costs' }))
    .toHaveAttribute('href', '/space/consumptions?view=year&year=2026');
});

test('members who cannot view consumptions neither see nor request costs', async () => {
  signIn([]);
  client.removeQueries({ queryKey: queryKeys.costs.all('space') });
  const screen = await renderDashboard();
  await expect.element(screen.getByRole('region', { name: 'Limits' })).toBeVisible();
  await expect.element(screen.getByRole('region', { name: 'Costs' })).not.toBeInTheDocument();
  expect(client.getQueryState(queryKeys.costs.all('space'))).toBeUndefined();
  await screen.getByRole('button', { name: 'Customize dashboard' }).click();
  await expect.element(screen.getByRole('menuitemcheckbox', { name: 'Costs' })).not.toBeInTheDocument();
});

test('compares the consumption, but not the meter readings, with the previous year', async () => {
  client.setQueryData(queryKeys.dashboard.consumptions('space', 2025), [
    { month: 9, name: 'Electricity', resourceId: 'power', unit: 'kWh', value: 95, descriptions: [] },
    { month: 12, name: 'Electricity', resourceId: 'power', unit: 'kWh', value: 130, descriptions: [] },
    { month: 9, name: 'Water', resourceId: 'water', unit: 'm³', value: 7, descriptions: [] },
  ]);
  const screen = await renderDashboard();
  const consumptions = screen.getByRole('region', { name: 'Consumptions' });
  await expect.element(consumptions.getByRole('list', { name: 'Legend' })).toBeVisible();
  await expect.element(consumptions.getByText('2025 (kWh)')).toBeInTheDocument();
  await expect.element(consumptions.getByRole('row', { name: 'Sep 101 95' })).toBeInTheDocument();
  await expect.element(consumptions.getByRole('cell', { name: '130' })).toBeInTheDocument();
  await screen.unmount();

  const meter = await renderDashboard('meter');
  await expect.element(meter.getByRole('region', { name: 'Consumptions' })).toBeVisible();
  await expect.element(meter.getByRole('list', { name: 'Legend' })).not.toBeInTheDocument();
});

test('a failed previous year keeps the chart and can be loaded again', async () => {
  let isAvailable = false;
  worker.use(
    http.get('*/api/spaces/space/dashboard/consumptions', () =>
      isAvailable
        ? HttpResponse.json([
            { month: 9, name: 'Electricity', resourceId: 'power', unit: 'kWh', value: 95, descriptions: [] },
          ])
        : new HttpResponse(null, { status: 503 }),
    ),
  );
  client.removeQueries({ queryKey: queryKeys.dashboard.consumptions('space', 2025) });
  const screen = await renderDashboard();
  await expect.element(screen.getByText('Could not load 2025 for comparison.')).toBeVisible();
  await expect.element(screen.getByRole('img', { name: 'January to December 2026, kWh' })).toBeVisible();

  isAvailable = true;
  await screen.getByRole('button', { name: 'Try again' }).click();
  await expect.element(screen.getByRole('list', { name: 'Legend' })).toMatchTextContent(/^20262025$/);
  await expect.element(screen.getByText('Could not load 2025 for comparison.')).not.toBeInTheDocument();
});
