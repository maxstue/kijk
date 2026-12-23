import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import type { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, test } from 'vite-plus/test';

import { Route as appRoute } from '@/routes/_authenticated/_app/route';
import type { Consumption } from '@/shared/types/domain';
import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { renderRoute } from '@/test/render-route';

const water = { id: 'water', name: 'Water', unit: 'l', icon: 'droplets', color: '#3b82f6' };
const electricity = { id: 'electricity', name: 'Electricity', unit: 'kWh', icon: 'zap', color: '#f59e0b' };

test('shows the consumption per month and resource with the change from the previous year', async () => {
  const { screen } = await renderYear('/space/consumptions?view=year&year=2026');

  await expect.element(screen.getByRole('columnheader', { name: /Electricity/ })).toMatchTextContent(/kWh/);
  await expect.element(screen.getByRole('row', { name: /^January/ })).toMatchTextContent(/^January90150$/);
  await expect.element(screen.getByRole('row', { name: /^March/ })).toMatchTextContent(/^March––$/);
  await expect.element(screen.getByRole('row', { name: /^Total/ })).toMatchTextContent(/^Total90150$/);
  await expect.element(screen.getByRole('row', { name: /^vs\. 2025/ })).toMatchTextContent(/^vs\. 2025-10%–$/);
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

  await expect.element(screen.getByRole('heading', { name: 'Annual overview' })).toBeVisible();
  await expect.element(screen.getByText('No consumptions in 2024.')).toBeVisible();
  await expect.element(screen.getByRole('table')).not.toBeInTheDocument();
});

test('records all meters of a resource without leaving the year', async () => {
  const api = 'http://localhost:5000/api/spaces/space';
  const waterId = '11111111-1111-4111-8111-111111111111';
  const [coldId, warmId] = ['22222222-2222-4222-8222-222222222221', '22222222-2222-4222-8222-222222222222'];
  const resource = { ...water, id: waterId };
  const meters = [
    { id: coldId, isArchived: false, name: 'Cold', resourceId: waterId, room: 'Bathroom' },
    { id: warmId, isArchived: false, name: 'Warm', resourceId: waterId, room: 'Bathroom' },
    { id: 'power', isArchived: false, name: null, resourceId: electricity.id, room: null },
  ];
  const bodies: unknown[] = [];
  worker.use(
    http.get(`${api}/consumptions`, () => HttpResponse.json([])),
    http.get(`${api}/meters`, () => HttpResponse.json(meters)),
    http.get(`${api}/resources`, () => HttpResponse.json(listPage([resource, electricity]))),
    http.post(`${api}/consumptions/readings`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json([]);
    }),
  );
  const { router, screen } = await renderRoute({
    initialEntry: '/space/consumptions?view=year&year=2025',
    overviewRoute: appRoute,
    seedQueryClient(client) {
      seedQueryClient(client);
      client.setQueryData(queryKeys.users.me, {
        status: 'Ready',
        user: {
          id: 'user',
          spaces: [{ id: 'space', isPersonal: true, role: { permissions: [SpacePermissions.consumptions.record] } }],
        },
      });
      client.setQueryData(queryKeys.consumptions.by('space', '2025'), [
        entry(resource, 'Cold', '2025-01-31', 100),
        entry(electricity, null, '2025-01-31', 100),
      ]);
    },
  });

  await screen.getByRole('button', { name: 'Add Water consumption' }).click();
  await expect.poll(() => screen.getByRole('dialog').getByRole('spinbutton').all().length).toBe(2);
  await screen.getByRole('spinbutton', { name: 'Water · Cold' }).fill('5');
  await screen.getByRole('spinbutton', { name: 'Water · Warm' }).fill('7');
  await screen.getByRole('button', { name: 'Save 2 entries' }).click();

  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  expect(router.state.location.search).toMatchObject({ view: 'year', year: 2025 });
  expect(bodies).toEqual([
    {
      date: '2025-12-31T00:00:00.000Z',
      readings: [
        expect.objectContaining({ meterId: coldId, value: 5 }),
        expect.objectContaining({ meterId: warmId, value: 7 }),
      ],
    },
  ]);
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
  client.setQueryData(queryKeys.consumptions.stats('space', '2026', 'january'), { stats: [] });
  client.setQueryData(queryKeys.consumptions.years('space'), { years: [2026, 2025] });
  client.setQueryData(queryKeys.costs.all('space'), []);
  client.setQueryData(queryKeys.limits.list('space'), listPage([]));
}
