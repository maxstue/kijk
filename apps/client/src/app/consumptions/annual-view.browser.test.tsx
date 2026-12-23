import { queryKeys } from '@kijk/api/query-keys';
import type { QueryClient } from '@tanstack/react-query';
import { expect, test } from 'vite-plus/test';

import { Route as appRoute } from '@/routes/_authenticated/_app/route';
import type { Consumption } from '@/shared/types/domain';
import { listPage } from '@/test/list-page';
import { renderRoute } from '@/test/render-route';

const water = { id: 'water', name: 'Water', unit: 'l', icon: 'droplets', color: '#3b82f6' };
const electricity = { id: 'electricity', name: 'Electricity', unit: 'kWh', icon: 'zap', color: '#f59e0b' };

test('shows the consumption per month and resource with the change from the previous year', async () => {
  const { screen } = await renderYear('/space/consumptions?view=year&year=2026');

  await expect.element(screen.getByRole('columnheader', { name: /Electricity/ })).toMatchTextContent(/kWh/);
  await expect.element(screen.getByRole('row', { name: /^January/ })).toMatchTextContent(/^January90150$/);
  await expect.element(screen.getByRole('row', { name: /^March/ })).toMatchTextContent(/^March––$/);
  await expect.element(screen.getByRole('row', { name: /^Total/ })).toMatchTextContent(/^Total90150$/);
  await expect
    .element(screen.getByRole('row', { name: /^Change from 2025/ }))
    .toMatchTextContent(/^Change from 2025-10%–$/);
});

test('shows the meters of a single resource', async () => {
  const { screen } = await renderYear('/space/consumptions?view=year&year=2026&resourceId=water');

  await expect
    .poll(() =>
      screen
        .getByRole('columnheader')
        .all()
        .map((header) => header.element().textContent),
    )
    .toEqual(['Month', 'Bathroom · Coldl', 'Bathroom · Warml', 'Totall']);
  await expect.element(screen.getByRole('row', { name: /^January/ })).toMatchTextContent(/^January10050150$/);
});

test('opens the entries of a month and keeps the resource filter', async () => {
  const { router, screen } = await renderYear('/space/consumptions?view=year&year=2026&resourceId=water');

  await screen.getByRole('link', { name: 'January' }).click();

  await expect
    .poll(() => router.state.location.search)
    .toMatchObject({ month: 'january', resourceId: 'water', view: 'month', year: 2026 });
});

test('says when the year has no consumptions', async () => {
  const { screen } = await renderYear('/space/consumptions?view=year&year=2024');

  await expect.element(screen.getByText('No consumptions in 2024.')).toBeVisible();
  await expect.element(screen.getByRole('table')).not.toBeInTheDocument();
});

function renderYear(initialEntry: string) {
  return renderRoute({ initialEntry, overviewRoute: appRoute, seedQueryClient });
}

function entry(
  resource: Consumption['resource'],
  name: string | null,
  date: string,
  calculatedConsumption: number,
): Consumption {
  return {
    id: `${resource.id}-${name}-${date}`,
    resource,
    meter: { id: `${resource.id}-${name}`, name, room: name && 'Bathroom' },
    name: resource.name,
    description: null,
    date: `${date}T00:00:00Z`,
    value: 5000,
    valueType: 'Absolute',
    startsNewMeterSegment: false,
    calculatedConsumption,
    calculatedMeterReading: 5000,
  };
}

function seedQueryClient(client: QueryClient) {
  client.setQueryData(queryKeys.consumptions.by('space', '2023'), []);
  client.setQueryData(queryKeys.consumptions.by('space', '2024'), []);
  client.setQueryData(queryKeys.consumptions.by('space', '2025'), [
    entry(electricity, null, '2025-01-31', 100),
    entry(electricity, null, '2025-02-28', 80),
  ]);
  const january = [
    entry(water, 'Warm', '2026-01-31', 50),
    entry(water, 'Cold', '2026-01-31', 100),
    entry(electricity, null, '2026-01-31', 90),
  ];
  client.setQueryData(queryKeys.consumptions.by('space', '2026'), january);
  client.setQueryData(queryKeys.consumptions.by('space', '2026', 'january'), january);
  client.setQueryData(queryKeys.consumptions.stats('space', '2026', 'january'), { stats: [] });
  client.setQueryData(queryKeys.consumptions.years('space'), { years: [2026, 2025] });
  client.setQueryData(queryKeys.limits.list('space'), listPage([]));
}
