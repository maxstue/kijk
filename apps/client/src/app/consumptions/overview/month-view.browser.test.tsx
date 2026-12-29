import type { Cost } from '@kijk/api/costs/types';
import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import type { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, onTestFinished, test } from 'vite-plus/test';
import { page } from 'vite-plus/test/browser';

import { Route as appRoute } from '@/routes/_authenticated/_app/route';
import type { Consumption, ConsumptionStats } from '@/shared/types/domain';
import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { renderRoute } from '@/test/render-route';

const water = { id: 'water', name: 'Water', unit: 'm³', icon: 'droplets', color: '#3b82f6' };
const electricity = { id: 'electricity', name: 'Electricity', unit: 'kWh', icon: 'zap', color: '#f59e0b' };
const gas = { id: 'gas', name: 'Gas', unit: 'm³', icon: 'flame', color: '#ef4444' };

test('shows one row per resource and opens the entries of its meters by room', async () => {
  const viewport = { height: window.innerHeight, width: window.innerWidth };
  onTestFinished(() => page.viewport(viewport.width, viewport.height));
  await page.viewport(1280, 900);
  const { screen } = await renderMonth();
  const row = screen.getByRole('button', { name: /^Water/ });
  await expect.element(row).toMatchTextContent(/2 entries/);
  await expect.element(row).toMatchTextContent(/16 m³/);
  await expect.element(row).toMatchTextContent(/~0\.53 m³ per day/);
  await expect.element(row).toMatchTextContent(/\+18% vs\. October/);
  await expect.element(row).toMatchTextContent(/-20% vs\. November 2025/);
  await expect.element(screen.getByText(/Meter reading 660 m³/)).not.toBeInTheDocument();
  await page.viewport(390, 844);
  await expect.element(row).toMatchTextContent(/\+18% vs\. Oct-20% vs\. Nov 2025/);

  await row.click();
  await expect.element(screen.getByRole('region', { name: 'Bathroom' })).toMatchTextContent(/Cold/);
  await expect.element(screen.getByRole('region', { name: 'Bathroom' })).toMatchTextContent(/Meter reading 660 m³/);
  await expect.element(screen.getByRole('region', { name: 'Bathroom' })).toMatchTextContent(/^Bathroom8 m³/);
  await expect.element(screen.getByRole('region', { name: 'Kitchen' })).toMatchTextContent(/Warm/);
  await row.click();
  await expect.element(screen.getByRole('region', { name: 'Bathroom' })).not.toBeInTheDocument();
});

test('expands and collapses all resources and marks those without entries or a comparison', async () => {
  const { screen } = await renderMonth();
  const rowOfGas = screen.getByRole('button', { name: /^Gas/ });
  await expect.element(rowOfGas).toMatchTextContent(/No entries this month/);
  await expect.element(screen.getByRole('button', { name: /^Electricity/ })).not.toMatchTextContent(/vs\.|per day/);

  await screen.getByRole('button', { name: 'Expand all' }).click();
  await expect.element(screen.getByText(/Meter reading 3,507 kWh/)).toBeVisible();
  await expect.element(screen.getByRole('region', { name: 'Kitchen' })).toBeVisible();
  await screen.getByRole('button', { name: 'Collapse all' }).click();
  await expect.element(screen.getByRole('region', { name: 'Kitchen' })).not.toBeInTheDocument();
});

test('offers edit, export and delete for an entry and adds one per resource', async () => {
  const deleted: unknown[] = [];
  worker.use(
    http.delete('http://localhost:5000/api/spaces/space/consumptions/:id', ({ params }) => {
      deleted.push(params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('http://localhost:5000/api/spaces/space/*', () => HttpResponse.json([])),
  );
  const { screen } = await renderMonth([SpacePermissions.consumptions.record]);
  await expect.element(screen.getByRole('button', { name: 'Add Gas consumption' })).toBeVisible();
  await screen.getByRole('button', { name: /^Electricity/ }).click();
  await screen.getByRole('button', { name: /^Actions for November, Nov 1, 2026/ }).click();

  await expect
    .element(screen.getByRole('menuitem', { name: 'Edit' }))
    .toHaveAttribute('href', '/space/consumptions/electricity?month=november&year=2026&view=month');
  await expect.element(screen.getByRole('menuitem', { name: 'Export as CSV' })).toBeVisible();
  await screen.getByRole('menuitem', { name: 'Delete' }).click();
  await screen.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect.element(screen.getByRole('alertdialog')).not.toBeInTheDocument();
  expect(deleted).toEqual(['electricity']);
});

test('members who only view consumptions cannot change entries', async () => {
  const { screen } = await renderMonth();
  await expect.element(screen.getByRole('button', { name: /^Add .* consumption$/ })).not.toBeInTheDocument();
  await screen.getByRole('button', { name: /^Electricity/ }).click();
  await screen.getByRole('button', { name: /^Actions for/ }).click();
  for (const name of ['Edit', 'Delete']) {
    await expect.element(screen.getByRole('menuitem', { name })).toHaveAttribute('aria-disabled', 'true');
  }
});

test('shows an unknown instead of no consumption for a month with a cost but without entries', async () => {
  const cost: Cost = {
    id: 'cost',
    resource: gas,
    firstMonth: '2026-11-01',
    lastMonth: '2026-11-01',
    amount: 80,
    note: null,
    consumption: null,
  };
  const { screen } = await renderMonth([], [cost]);
  const row = screen.getByRole('button', { name: /^Gas/ });
  await expect.element(row).toMatchTextContent(/No entries this month–80,00/);
  await expect.element(row).not.toMatchTextContent(/0 m³|vs\./);
});

function renderMonth(permissions: string[] = [], costs: Cost[] = []) {
  return renderRoute({
    initialEntry: '/space/consumptions?month=november&year=2026',
    overviewRoute: appRoute,
    seedQueryClient: (client) => {
      client.setQueryData(queryKeys.users.me, {
        status: 'Ready',
        user: { id: 'user', spaces: [{ id: 'space', isPersonal: true, role: { permissions } }] },
      });
      seedQueryClient(client);
      client.setQueryData(queryKeys.costs.all('space'), costs);
    },
  });
}

function entry(id: string, resource: Consumption['resource'], meter: Partial<Consumption['meter']>, reading: number) {
  return {
    id,
    resource,
    meter: { id, name: null, room: null, ...meter },
    name: 'November',
    description: null,
    date: '2026-11-01T00:00:00Z',
    value: reading,
    valueType: 'Absolute',
    startsNewMeterSegment: false,
    calculatedConsumption: 8,
    calculatedMeterReading: reading,
  } satisfies Consumption;
}

function stat(
  resource: Consumption['resource'],
  monthTotal: number,
  dailyAverage: number | null = null,
  previousMonthChange: number | null = null,
  previousYearChange: number | null = null,
): ConsumptionStats {
  return { resource, monthTotal, dailyAverage, previousMonthChange, previousYearChange };
}

function seedQueryClient(client: QueryClient) {
  const entries = [
    entry('kitchen', water, { name: 'Warm', room: 'Kitchen' }, 90),
    entry('bathroom', water, { name: 'Cold', room: 'Bathroom' }, 660),
    entry('electricity', electricity, {}, 3507),
  ];
  client.setQueryData(queryKeys.consumptions.by('space', '2026'), [
    ...entries,
    { ...entry('october', water, { name: 'Attic' }, 80), date: '2026-10-31T00:00:00Z' },
  ]);
  client.setQueryData(queryKeys.consumptions.years('space'), { years: [2026] });
  client.setQueryData(queryKeys.costs.all('space'), []);
  client.setQueryData(queryKeys.limits.list('space'), listPage([]));
  client.setQueryData(queryKeys.consumptions.stats('space', '2026', 'november'), {
    stats: [stat(water, 16, 0.53, 0.18, -0.2), stat(electricity, 8), stat(gas, 0)],
  });
}
