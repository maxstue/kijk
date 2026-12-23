import { queryKeys } from '@kijk/api/query-keys';
import type { QueryClient } from '@tanstack/react-query';
import { expect, test } from 'vite-plus/test';

import { Route as appRoute } from '@/routes/_authenticated/_app/route';
import type { Consumption, ConsumptionStats } from '@/shared/types/domain';
import { listPage } from '@/test/list-page';
import { renderRoute } from '@/test/render-route';

const water = { id: 'water', name: 'Water', unit: 'm³', icon: 'droplets', color: '#3b82f6' };
const electricity = { id: 'electricity', name: 'Electricity', unit: 'kWh', icon: 'zap', color: '#f59e0b' };
const gas = { id: 'gas', name: 'Gas', unit: 'm³', icon: 'flame', color: '#ef4444' };

test('shows one row per resource and opens the entries of its meters by room', async () => {
  const { screen } = await renderMonth();
  const row = screen.getByRole('button', { name: /^Water/ });
  await expect.element(row).toMatchTextContent(/2 entries/);
  await expect.element(row).toMatchTextContent(/16 m³/);
  await expect.element(row).toMatchTextContent(/\+2 vs\. previous month/);
  await expect.element(row).toMatchTextContent(/-4 vs\. November 2025/);
  await expect.element(screen.getByText(/Meter reading 660 m³/)).not.toBeInTheDocument();

  await row.click();
  await expect.element(screen.getByRole('region', { name: 'Bathroom' })).toMatchTextContent(/Cold/);
  await expect.element(screen.getByRole('region', { name: 'Bathroom' })).toMatchTextContent(/Meter reading 660 m³/);
  await expect.element(screen.getByRole('region', { name: 'Kitchen' })).toMatchTextContent(/Warm/);
  await row.click();
  await expect.element(screen.getByRole('region', { name: 'Bathroom' })).not.toBeInTheDocument();
});

test('expands and collapses all resources and marks those without entries or a previous month', async () => {
  const { screen } = await renderMonth();
  const rowOfGas = screen.getByRole('button', { name: /^Gas/ });
  await expect.element(rowOfGas).toMatchTextContent(/No entries this month/);
  await expect.element(screen.getByRole('button', { name: /^Electricity/ })).not.toMatchTextContent(/vs\./);

  await screen.getByRole('button', { name: 'Expand all' }).click();
  await expect.element(screen.getByText(/Meter reading 3,507 kWh/)).toBeVisible();
  await expect.element(screen.getByRole('region', { name: 'Kitchen' })).toBeVisible();
  await screen.getByRole('button', { name: 'Collapse all' }).click();
  await expect.element(screen.getByRole('region', { name: 'Kitchen' })).not.toBeInTheDocument();
});

function renderMonth() {
  return renderRoute({
    initialEntry: '/space/consumptions?month=november&year=2026',
    overviewRoute: appRoute,
    seedQueryClient,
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
  previousMonthTotal: number,
  previousYearMonthTotal: number,
): ConsumptionStats {
  return { resource, monthTotal, previousMonthTotal, previousYearMonthTotal };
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
    stats: [stat(water, 16, 14, 20), stat(electricity, 8, 0, 0), stat(gas, 0, 30, 0)],
  });
}
