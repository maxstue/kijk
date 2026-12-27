import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { http, HttpResponse } from 'msw';
import { expect, test, vi } from 'vite-plus/test';

import { Route as consumptionsRoute } from '@/routes/_authenticated/_app/$spaceId/consumptions/_overview/route';
import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { renderRoute } from '@/test/render-route';

test('loads the canonical consumption URL and closes to the overview while preserving search', async () => {
  const resource = {
    color: '#123456',
    creatorType: 'User',
    id: 'resource-7',
    name: 'Electricity',
    unit: 'kWh',
  };
  const { router, screen } = await renderRoute({
    initialEntry: '/space/consumptions/consumption-42?view=month&year=2026&month=september',
    overviewRoute: consumptionsRoute,
    seedQueryClient(queryClient) {
      queryClient.setQueryData(queryKeys.consumptions.detail('space', 'consumption-42'), {
        date: '2026-09-08',
        id: 'consumption-42',
        meter: { id: 'meter-1', name: null, room: null },
        name: 'Office electricity',
        resource,
        value: 42,
      });
      queryClient.setQueryData(queryKeys.resources.list('space'), listPage([resource]));
      queryClient.setQueryData(queryKeys.meters.all('space'), []);
      queryClient.setQueryData(queryKeys.costs.all('space'), []);
      queryClient.setQueryData(queryKeys.limits.list('space'), listPage([]));
      queryClient.setQueryData(queryKeys.consumptions.by('space', '2026'), []);
      queryClient.setQueryData(queryKeys.consumptions.by('space'), []);
    },
  });

  await expect.element(screen.getByRole('heading', { name: 'Edit Electricity consumption' })).toBeVisible();
  await expect.element(screen.getByRole('textbox', { name: 'Meter reading' })).toHaveValue('42');
  await screen.getByRole('button', { name: 'Close' }).click();

  await vi.waitFor(() => expect(router.state.location.pathname).toBe('/space/consumptions'));
  expect(router.state.location.search).toEqual({ month: 'september', view: 'month', year: 2026 });
});

test('shows the resulting consumption and saves a changed entry type', async () => {
  const bodies: unknown[] = [];
  const id = '33333333-3333-4333-8333-333333333332';
  const resource = { color: '#123456', id: '11111111-1111-4111-8111-111111111112', name: 'Electricity', unit: 'kWh' };
  const meter = { id: '22222222-2222-4222-8222-222222222223', name: null, room: null };
  const entry = (entryId: string, date: string, value: number) => ({
    calculatedConsumption: 100,
    calculatedMeterReading: value,
    date: `${date}T00:00:00Z`,
    id: entryId,
    meter,
    name: resource.name,
    resource,
    startsNewMeterSegment: false,
    description: 'Old fridge',
    value,
    valueType: 'Absolute',
  });
  // The previous reading is from another year; the newer entry must not be used.
  const entries = [
    entry('newer', '2026-02-28', 900),
    entry(id, '2026-01-31', 700),
    entry('previous', '2025-12-31', 500),
    entry('november', '2025-11-30', 400),
    entry('october', '2025-10-31', 300),
  ];
  worker.use(
    http.get('http://localhost:5000/api/spaces/space/limits', () => HttpResponse.json(listPage([]))),
    http.get('http://localhost:5000/api/spaces/space/*', () => HttpResponse.json([])),
    http.put(`http://localhost:5000/api/spaces/space/consumptions/${id}`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(entries[1]);
    }),
  );
  const { router, screen } = await renderRoute({
    initialEntry: `/space/consumptions/${id}?view=year&year=2026`,
    overviewRoute: consumptionsRoute,
    seedQueryClient(queryClient) {
      queryClient.setQueryData(queryKeys.users.me, {
        status: 'Ready',
        user: {
          id: 'user',
          spaces: [{ id: 'space', isPersonal: true, role: { permissions: [SpacePermissions.consumptions.record] } }],
        },
      });
      queryClient.setQueryData(queryKeys.consumptions.detail('space', id), entries[1]);
      queryClient.setQueryData(queryKeys.consumptions.by('space'), entries);
      queryClient.setQueryData(queryKeys.limits.list('space'), listPage([]));
      queryClient.setQueryData(queryKeys.resources.list('space'), listPage([resource]));
      queryClient.setQueryData(queryKeys.meters.all('space'), [
        { ...meter, resourceId: resource.id, isArchived: false },
      ]);
    },
  });

  const value = screen.getByRole('textbox', { name: 'Meter reading' });
  await expect.element(screen.getByText('Last 500 kWh · Dec 31, 2025 · Consumption 200 kWh')).toBeVisible();
  await value.fill('400');
  await screen.getByRole('button', { name: 'Save changes' }).click();
  await expect.element(screen.getByText('Must be at least 500, the last reading')).toBeVisible();
  await value.fill('7100');
  await expect.element(screen.getByText(/Unusually high/)).toBeVisible();
  await value.fill('710,0');
  await expect.element(screen.getByText(/Unusually high/)).not.toBeInTheDocument();
  await expect.element(screen.getByText(/Consumption 210 kWh/)).toBeVisible();
  await screen.getByRole('checkbox', { name: 'First reading of a new or reset meter' }).click();
  await expect.element(screen.getByText('This reading is the starting point.')).toBeVisible();

  await screen.getByRole('button', { name: 'Consumed amount' }).click();
  // The reading must not become an amount.
  await expect.element(screen.getByRole('textbox', { name: 'Consumed amount' })).toHaveValue('');
  await screen.getByRole('button', { name: 'Save changes' }).click();
  await expect.element(screen.getByText('Enter a value')).toBeVisible();
  await screen.getByRole('textbox', { name: 'Consumed amount' }).fill('42');
  await expect.element(screen.getByRole('textbox', { name: 'Description (optional)' })).toHaveValue('Old fridge');
  await screen.getByRole('textbox', { name: 'Description (optional)' }).fill('');
  await screen.getByRole('button', { name: 'Save changes' }).click();

  await vi.waitFor(() => expect(router.state.location.pathname).toBe('/space/consumptions'));
  expect(bodies).toEqual([
    expect.objectContaining({ description: '', startsNewMeterSegment: false, value: 42, valueType: 'Relative' }),
  ]);
});
