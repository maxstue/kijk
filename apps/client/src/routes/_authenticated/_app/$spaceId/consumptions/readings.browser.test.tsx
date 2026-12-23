import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import type { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, test } from 'vite-plus/test';

import { Route as overviewRoute } from '@/routes/_authenticated/_app/$spaceId/consumptions/_overview/route';
import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { renderRoute } from '@/test/render-route';

const api = 'http://localhost:5000/api/spaces/space';
const waterId = '11111111-1111-4111-8111-111111111111';
const powerId = '11111111-1111-4111-8111-111111111112';
const gasId = '11111111-1111-4111-8111-111111111113';
const coldId = '22222222-2222-4222-8222-222222222221';
const warmId = '22222222-2222-4222-8222-222222222222';
const powerMeterId = '22222222-2222-4222-8222-222222222223';

const resources = [
  { id: waterId, name: 'Water', unit: 'L', color: '#3b82f6', icon: 'droplet' },
  { id: powerId, name: 'Electricity', unit: 'kWh', color: '#eab308', icon: 'zap' },
  { id: gasId, name: 'Gas', unit: 'm³', color: '#ef4444', icon: 'flame' },
];
const meters = [
  { id: coldId, resourceId: waterId, name: 'Cold', room: 'Bathroom', isArchived: false },
  { id: warmId, resourceId: waterId, name: 'Warm', room: 'Bathroom', isArchived: false },
  { id: powerMeterId, resourceId: powerId, name: null, room: null, isArchived: false },
];
const lastReading = (meterId: string, calculatedMeterReading: number) => ({
  id: meterId,
  meter: { id: meterId },
  date: '2025-12-31T00:00:00Z',
  calculatedMeterReading,
});
const consumptions = [lastReading(coldId, 600), lastReading(warmId, 8000), lastReading(powerMeterId, 500)];

function seedQueryClient(client: QueryClient) {
  client.setQueryData(queryKeys.users.me, {
    status: 'Ready',
    user: {
      id: 'user',
      spaces: [{ id: 'space', isPersonal: true, role: { permissions: [SpacePermissions.consumptions.record] } }],
    },
  });
  client.setQueryData(queryKeys.consumptions.by('space'), consumptions);
  client.setQueryData(queryKeys.meters.all('space'), meters);
  client.setQueryData(queryKeys.resources.list('space'), listPage(resources));
}

const renderPage = () =>
  renderRoute({
    initialEntry: '/space/consumptions/readings?month=january&year=2026',
    overviewRoute,
    seedQueryClient,
  });

test('saves the filled meters together and returns to the month of the readings', async () => {
  const bodies: unknown[] = [];
  worker.use(
    http.get(`${api}/consumptions`, () => HttpResponse.json(consumptions)),
    http.get(`${api}/meters`, () => HttpResponse.json(meters)),
    http.post(`${api}/consumptions/readings`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json([]);
    }),
  );
  const { router, screen } = await renderPage();
  const bathroom = screen.getByRole('region', { name: 'Bathroom' });

  await expect.element(screen.getByRole('button', { name: 'Save reading' })).toBeDisabled();
  await bathroom.getByRole('spinbutton', { name: 'Water · Cold' }).fill('660.5');
  await expect.element(bathroom.getByText('+60.5 L')).toBeVisible();

  // Gas has no meter yet; its first reading creates one.
  await expect.element(screen.getByRole('spinbutton', { name: 'Gas' })).not.toBeInTheDocument();
  await screen.getByRole('button', { name: 'Show 1 more resource' }).click();
  await screen.getByRole('spinbutton', { name: 'Gas' }).fill('42');
  await screen.getByRole('button', { name: 'Save 2 readings' }).click();

  await expect.poll(() => router.state.location.pathname).toBe('/space/consumptions');
  expect(router.state.location.search).toMatchObject({ month: 'january', year: 2026 });
  expect(bodies).toEqual([
    {
      date: '2026-01-31T00:00:00.000Z',
      readings: [
        { resourceId: waterId, meterId: coldId, value: 660.5, replacement: null },
        { resourceId: gasId, value: 42, replacement: null },
      ],
    },
  ]);
});

test('rejects a reading below the last one unless the meter was replaced', async () => {
  const bodies: unknown[] = [];
  worker.use(
    http.post(`${api}/consumptions/readings`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(
        { title: 'Validation', detail: 'Electricity: not possible', status: 400 },
        { status: 400 },
      );
    }),
  );
  const { router, screen } = await renderPage();
  const power = screen.getByRole('region', { name: 'Without a room' });

  await power.getByRole('spinbutton', { name: 'Electricity' }).fill('7');
  await screen.getByRole('button', { name: 'Save reading' }).click();
  await expect.element(power.getByText('Must be at least 500, the last reading')).toBeVisible();
  expect(bodies).toEqual([]);

  await power.getByRole('button', { name: 'Meter replaced?' }).click();
  await expect.element(power.getByText(/Must be at least/)).not.toBeInTheDocument();
  await screen.getByRole('button', { name: 'Save reading' }).click();
  await expect.element(power.getByText('Enter the last reading of the old meter')).toBeVisible();
  await power.getByRole('spinbutton', { name: 'Last reading of the old meter' }).fill('520');
  await expect.element(power.getByText('+27 kWh')).toBeVisible();
  await screen.getByRole('button', { name: 'Save reading' }).click();

  await expect.poll(() => bodies).toHaveLength(1);
  expect(bodies[0]).toMatchObject({
    readings: [{ meterId: powerMeterId, value: 7, replacement: { finalReading: 520, initialReading: 0 } }],
  });
  // Nothing was saved, so the entered values stay.
  await expect.element(power.getByRole('spinbutton', { name: 'Electricity' })).toHaveValue(7);
  expect(router.state.location.pathname).toBe('/space/consumptions/readings');
});
