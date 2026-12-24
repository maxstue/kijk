import type { Cost } from '@kijk/api/costs/types';
import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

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
    { month: 9, name: 'Electricity', resourceId: 'power', unit: 'kWh', value: 101 },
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
  // A bill of several months has no amount for a single one, but can be compared with the previous year.
  expect(row(/^Water/)).toMatch(/In bill Jan\s–\sDec 2026330,00\s€\+10% vs\. 2025$/);
  expect(row(/^Total/)).toMatch(/80,00\s€480,00\s€$/);
  await expect.element(screen.getByText('Gas')).not.toBeInTheDocument();
  await expect
    .element(screen.getByRole('link', { name: 'View all costs' }))
    .toHaveAttribute('href', '/space/consumptions?view=year&year=2026');
});

test('explains a year without costs', async () => {
  const screen = await renderDashboard();
  await expect.element(screen.getByText('No costs in 2026.')).toBeVisible();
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
    { month: 9, name: 'Electricity', resourceId: 'power', unit: 'kWh', value: 95 },
    { month: 12, name: 'Electricity', resourceId: 'power', unit: 'kWh', value: 130 },
    { month: 9, name: 'Water', resourceId: 'water', unit: 'm³', value: 7 },
  ]);
  const screen = await renderDashboard();
  const consumptions = screen.getByRole('region', { name: 'Consumptions' });
  await expect.element(consumptions.getByText(/Dashed: 2025/)).toBeVisible();
  await expect.element(consumptions.getByText('2025 (kWh)')).toBeInTheDocument();
  await expect.element(consumptions.getByRole('row', { name: 'Sep 101 95' })).toBeInTheDocument();
  await expect.element(consumptions.getByRole('cell', { name: '130' })).toBeInTheDocument();
  await screen.unmount();

  const meter = await renderDashboard('meter');
  await expect.element(meter.getByRole('region', { name: 'Consumptions' })).toBeVisible();
  await expect.element(meter.getByText(/Dashed/)).not.toBeInTheDocument();
});
