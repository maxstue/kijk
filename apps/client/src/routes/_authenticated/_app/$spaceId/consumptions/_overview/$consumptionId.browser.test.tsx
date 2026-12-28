import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Toaster } from '@kijk/ui/components/toaster';
import { http, HttpResponse } from 'msw';
import { expect, test, vi } from 'vite-plus/test';
import { page, userEvent } from 'vite-plus/test/browser';
import { render } from 'vitest-browser-react';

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
      queryClient.setQueryData(queryKeys.consumptions.references('space', '2026-09-08', 'consumption-42'), []);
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
  const entry = {
    calculatedConsumption: 200,
    calculatedMeterReading: 700,
    date: '2026-01-31T00:00:00Z',
    id,
    meter,
    name: resource.name,
    resource,
    startsNewMeterSegment: false,
    description: 'Old fridge',
    value: 700,
    valueType: 'Absolute',
  };
  const requested: string[] = [];
  worker.use(
    http.get('http://localhost:5000/api/spaces/space/limits', () => HttpResponse.json(listPage([]))),
    http.get('http://localhost:5000/api/spaces/space/consumptions/references', ({ request }) => {
      requested.push(new URL(request.url).search);
      // The first try for another day fails.
      if (requested.length === 2) {
        return HttpResponse.json({ title: 'Error', status: 500 }, { status: 500 });
      }
      return HttpResponse.json([
        {
          meterId: meter.id,
          latestValueType: 'Absolute',
          previousReading: { value: 500, date: '2025-12-31T00:00:00Z' },
          expectedMaximum: { amount: 103.33, days: 31, unusualAbove: 420 },
        },
      ]);
    }),
    http.get('http://localhost:5000/api/spaces/space/*', () => HttpResponse.json([])),
    http.put(`http://localhost:5000/api/spaces/space/consumptions/${id}`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ entry, reachedLimits: [] });
    }),
  );
  await render(<Toaster position='top-right' />);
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
      queryClient.setQueryData(queryKeys.consumptions.detail('space', id), entry);
      queryClient.setQueryData(queryKeys.limits.list('space'), listPage([]));
      queryClient.setQueryData(queryKeys.resources.list('space'), listPage([resource]));
      queryClient.setQueryData(queryKeys.meters.all('space'), [
        { ...meter, resourceId: resource.id, isArchived: false },
      ]);
    },
  });

  const value = screen.getByRole('textbox', { name: 'Meter reading' });
  await expect.element(screen.getByText('Last 500 kWh · Dec 31, 2025 · Consumption 200 kWh')).toBeVisible();
  expect(requested).toEqual([`?date=2026-01-31&entryId=${id}`]);
  await value.fill('400');
  await screen.getByRole('button', { name: 'Save changes' }).click();
  await expect.element(screen.getByText('Must be at least 500, the last reading')).toBeVisible();
  // Another day can have another previous reading.
  await screen.getByRole('button', { name: 'Jan 31, 2026' }).click();
  await screen.getByRole('button', { name: /January 30th, 2026/ }).click();
  await userEvent.keyboard('{Escape}');
  await expect.element(screen.getByText('Must be at least 500, the last reading')).not.toBeInTheDocument();
  // The toast is outside of the dialog, which has to stay open.
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect.element(page.getByText('The last readings could not be loaded')).not.toBeInTheDocument();
  await expect.poll(() => requested.slice(1)).toEqual(Array(2).fill(`?date=2026-01-30&entryId=${id}`));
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
