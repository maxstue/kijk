import type { ConsumptionReference } from '@kijk/api/consumptions/types';
import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Toaster } from '@kijk/ui/components/toaster';
import type { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';
import { expect, onTestFinished, test, vi } from 'vite-plus/test';
import { page, userEvent } from 'vite-plus/test/browser';
import { render } from 'vitest-browser-react';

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
const reference = (meterId: string, value: number): ConsumptionReference => ({
  meterId,
  latestValueType: 'Absolute',
  previousReading: { value, date: '2025-12-31T00:00:00Z' },
  expectedMaximum: null,
});
const references = [reference(coldId, 600), reference(warmId, 8000), reference(powerMeterId, 500)];
/** References for the date the page starts with. */
const referencesKey = queryKeys.consumptions.references('space', '2026-01-31');

function seedQueryClient(client: QueryClient) {
  client.setQueryData(queryKeys.users.me, {
    status: 'Ready',
    user: {
      id: 'user',
      spaces: [{ id: 'space', isPersonal: true, role: { permissions: [SpacePermissions.consumptions.record] } }],
    },
  });
  client.setQueryData(referencesKey, references);
  client.setQueryData(queryKeys.meters.all('space'), meters);
  client.setQueryData(queryKeys.resources.list('space'), listPage(resources));
}

const renderPage = (seed = seedQueryClient, period = 'month=january&year=2026') =>
  renderRoute({
    initialEntry: `/space/consumptions/readings?${period}`,
    overviewRoute,
    seedQueryClient: seed,
  });

test('saves the filled meters together and returns to the month of the readings', async () => {
  const bodies: unknown[] = [];
  worker.use(
    http.get(`${api}/consumptions/references`, () => HttpResponse.json(references)),
    http.get(`${api}/meters`, () => HttpResponse.json(meters)),
    http.post(`${api}/consumptions/readings`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({
        entries: [],
        reachedLimits: [
          {
            id: 'limit',
            name: 'Water',
            room: 'Bathroom',
            unit: 'L',
            limit: 50,
            actualValue: 60.5,
            period: 'Month',
            periodStart: '2026-01-01T00:00:00Z',
          },
        ],
      });
    }),
  );
  await render(<Toaster />);
  const { router, screen } = await renderPage();
  const bathroom = screen.getByRole('region', { name: 'Bathroom' });

  await expect.element(screen.getByRole('button', { name: 'Save entry' })).toBeDisabled();
  await bathroom.getByRole('textbox', { name: 'Water · Cold' }).fill('660,5');
  await expect.element(bathroom.getByText('+60.5 L')).toBeVisible();

  // Gas has no meter yet; its first reading creates one.
  await expect.element(screen.getByRole('textbox', { name: 'Gas' })).not.toBeInTheDocument();
  await screen.getByRole('button', { name: 'Show 1 more resource' }).click();
  await screen.getByRole('textbox', { name: 'Gas' }).fill('42');
  await screen.getByRole('button', { name: 'Save 2 entries' }).click();

  await expect.poll(() => router.state.location.pathname).toBe('/space/consumptions');
  expect(router.state.location.search).toMatchObject({ month: 'january', year: 2026 });
  await expect.element(page.getByText('Limit reached: Water · Bathroom')).toBeVisible();
  await expect.element(page.getByText('60.5 of 50 L used in January 2026.')).toBeVisible();
  expect(bodies).toEqual([
    {
      date: '2026-01-31T00:00:00.000Z',
      readings: [
        { resourceId: waterId, meterId: coldId, value: 660.5, valueType: 'Absolute', replacement: null },
        { resourceId: gasId, value: 42, valueType: 'Absolute', replacement: null },
      ],
    },
  ]);
});

test('starts with the focus on the meter of the link', async () => {
  const { screen } = await renderPage(seedQueryClient, `meter=${powerMeterId}&month=january&year=2026`);
  await expect.element(screen.getByLabelText('Electricity', { exact: true })).toHaveFocus();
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

  await power.getByRole('textbox', { name: 'Electricity' }).fill('7');
  await screen.getByRole('button', { name: 'Save entry' }).click();
  await expect.element(power.getByText('Must be at least 500, the last reading')).toBeVisible();
  expect(bodies).toEqual([]);

  await power.getByRole('button', { name: 'Options for Electricity' }).click();
  await screen.getByRole('menuitem', { name: 'Meter was replaced' }).click();
  await expect.element(power.getByText(/Must be at least/)).not.toBeInTheDocument();
  await screen.getByRole('button', { name: 'Save entry' }).click();
  await expect.element(power.getByText('Enter the last reading of the old meter')).toBeVisible();
  await power.getByRole('textbox', { name: 'Last reading of the old meter' }).fill('520');
  await expect.element(power.getByText('+27 kWh')).toBeVisible();
  await screen.getByRole('button', { name: 'Save entry' }).click();

  await expect.poll(() => bodies).toHaveLength(1);
  expect(bodies[0]).toMatchObject({
    readings: [{ meterId: powerMeterId, value: 7, replacement: { finalReading: 520, initialReading: 0 } }],
  });
  // Nothing was saved, so the entered values stay.
  await expect.element(power.getByRole('textbox', { name: 'Electricity' })).toHaveValue('7');
  expect(router.state.location.pathname).toBe('/space/consumptions/readings');
});

test('saves a description with the reading and asks for a value first', async () => {
  const bodies: unknown[] = [];
  worker.use(
    http.get(`${api}/consumptions/references`, () => HttpResponse.json(references)),
    http.get(`${api}/meters`, () => HttpResponse.json(meters)),
    http.post(`${api}/consumptions/readings`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ entries: [], reachedLimits: [] });
    }),
  );
  const { router, screen } = await renderPage();
  await screen.getByRole('button', { name: 'Options for Electricity' }).click();
  await screen.getByRole('menuitem', { name: 'Add a description' }).click();
  await screen.getByRole('textbox', { name: 'Description (optional)' }).fill(' New fridge ');
  await screen.getByRole('textbox', { name: 'Water · Cold' }).fill('660');
  await screen.getByRole('button', { name: 'Save entry' }).click();
  await expect.element(screen.getByText('Enter a value to save the description')).toBeVisible();
  await screen.getByRole('textbox', { name: 'Electricity' }).fill('590');
  await screen.getByRole('button', { name: 'Save 2 entries' }).click();

  await expect.poll(() => router.state.location.pathname).toBe('/space/consumptions');
  expect(bodies).toEqual([
    {
      date: '2026-01-31T00:00:00.000Z',
      readings: [
        {
          resourceId: powerId,
          meterId: powerMeterId,
          value: 590,
          valueType: 'Absolute',
          replacement: null,
          description: 'New fridge',
        },
        { resourceId: waterId, meterId: coldId, value: 660, valueType: 'Absolute', replacement: null },
      ],
    },
  ]);
});

test('records the consumed amount without a meter reading', async () => {
  const bodies: unknown[] = [];
  // The latest entry of the warm meter is an amount, so its row starts with one.
  const changed = [{ ...reference(warmId, 8020), latestValueType: 'Relative' }, reference(coldId, 600)];
  worker.use(
    http.get(`${api}/consumptions/references`, () => HttpResponse.json(changed)),
    http.get(`${api}/meters`, () => HttpResponse.json(meters)),
    http.post(`${api}/consumptions/readings`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ entries: [], reachedLimits: [] });
    }),
  );
  const { router, screen } = await renderPage((client) => {
    seedQueryClient(client);
    client.setQueryData(referencesKey, changed);
  });
  const bathroom = screen.getByRole('region', { name: 'Bathroom' });

  await bathroom.getByRole('button', { name: 'Options for Water · Cold' }).click();
  await screen.getByRole('menuitem', { name: 'Enter amount instead' }).click();
  await expect.poll(() => bathroom.getByText('Amount since the last entry').elements()).toHaveLength(2);
  await bathroom.getByRole('textbox', { name: 'Water · Cold' }).fill('30');
  await expect.element(bathroom.getByText('+30 L')).toBeVisible();
  await bathroom.getByRole('textbox', { name: 'Water · Warm' }).fill('15');
  await screen.getByRole('button', { name: 'Save 2 entries' }).click();

  await expect.poll(() => router.state.location.pathname).toBe('/space/consumptions');
  expect(bodies).toMatchObject([
    {
      readings: [
        { meterId: coldId, value: 30, valueType: 'Relative', replacement: null },
        { meterId: warmId, value: 15, valueType: 'Relative', replacement: null },
      ],
    },
  ]);
});

test('points out an unusually high consumption but still saves it', async () => {
  const bodies: unknown[] = [];
  const changed = [
    { ...reference(powerMeterId, 400), expectedMaximum: { amount: 113.33, days: 34, unusualAbove: 226.67 } },
  ];
  worker.use(
    http.get(`${api}/consumptions/references`, () => HttpResponse.json(changed)),
    http.get(`${api}/meters`, () => HttpResponse.json(meters)),
    http.post(`${api}/consumptions/readings`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ entries: [], reachedLimits: [] });
    }),
  );
  const { router, screen } = await renderPage((client) => {
    seedQueryClient(client);
    client.setQueryData(referencesKey, changed);
  });
  const reading = screen.getByRole('textbox', { name: 'Electricity' });

  await reading.fill('510');
  await expect.element(screen.getByText('+110 kWh')).toBeVisible();
  await expect.element(screen.getByText(/Unusually high/)).not.toBeInTheDocument();
  await reading.fill('5100');
  await expect.element(screen.getByText(/Unusually high.*at most about 110 kWh in 34 days/)).toBeVisible();

  await screen.getByRole('button', { name: 'Save entry' }).click();
  await expect.poll(() => router.state.location.pathname).toBe('/space/consumptions');
  expect(bodies).toHaveLength(1);
});

test('does not save a text that is no number', async () => {
  const { screen } = await renderPage();
  const power = screen.getByRole('region', { name: 'Without a room' });
  const reading = power.getByRole('textbox', { name: 'Electricity' });
  await reading.fill('5l0');
  await screen.getByRole('button', { name: 'Save entry' }).click();
  await expect.element(power.getByText('Enter a number')).toBeVisible();
  await expect.element(reading).toHaveValue('5l0');
  await reading.fill('510');
  await expect.element(power.getByText('+10 kWh')).toBeVisible();
  await expect.element(power.getByText('Enter a number')).not.toBeInTheDocument();
});

test('switching back to a reading applies its rules again', async () => {
  const { screen } = await renderPage();
  const power = screen.getByRole('region', { name: 'Without a room' });
  await power.getByRole('button', { name: 'Options for Electricity' }).click();
  await screen.getByRole('menuitem', { name: 'Enter amount instead' }).click();
  await power.getByRole('textbox', { name: 'Electricity' }).fill('7');
  await expect.element(power.getByText('+7 kWh')).toBeVisible();

  await power.getByRole('button', { name: 'Enter reading instead' }).click();
  await screen.getByRole('button', { name: 'Save entry' }).click();
  await expect.element(power.getByText('Must be at least 500, the last reading')).toBeVisible();
});

test('asks before entered readings are lost by leaving the page', async () => {
  const { router, screen } = await renderPage();
  const cold = screen.getByRole('textbox', { name: 'Water · Cold' });
  await cold.fill('660');

  await screen.getByRole('link', { name: 'Consumptions' }).click();
  await screen.getByRole('button', { name: 'Keep editing' }).click();
  await expect.element(screen.getByRole('alertdialog')).not.toBeInTheDocument();
  await expect.element(cold).toHaveValue('660');
  expect(router.state.location.pathname).toBe('/space/consumptions/readings');

  await screen.getByRole('link', { name: 'Consumptions' }).click();
  await screen.getByRole('button', { name: 'Discard' }).click();
  await expect.poll(() => router.state.location.pathname).toBe('/space/consumptions');
  expect(router.state.location.search).toMatchObject({ month: 'january', year: 2026 });
});

test('leaves without a question while nothing was entered', async () => {
  const { router, screen } = await renderPage();
  await screen.getByRole('link', { name: 'Consumptions' }).click();
  await expect.poll(() => router.state.location.pathname).toBe('/space/consumptions');
});

test('loads outdated meters again before the rows are built', async () => {
  const gasMeter = { id: gasId, resourceId: gasId, name: null, room: 'Cellar', isArchived: false };
  worker.use(http.get(`${api}/meters`, () => HttpResponse.json([...meters, gasMeter])));
  const { screen } = await renderPage((client) => {
    seedQueryClient(client);
    void client.invalidateQueries({ queryKey: queryKeys.meters.all('space') });
  });
  await expect.element(screen.getByRole('region', { name: 'Cellar' })).toBeVisible();
});

test('starts with today when the selected month is in the future', async () => {
  vi.useFakeTimers({ now: new Date(2026, 10, 12, 9), toFake: ['Date'] });
  onTestFinished(() => void vi.useRealTimers());
  worker.use(http.get(`${api}/consumptions/references`, () => HttpResponse.json(references)));
  const { screen } = await renderPage(undefined, 'month=december&year=2026');
  await expect.element(screen.getByRole('button', { name: 'Nov 12, 2026' })).toBeVisible();
});

test('compares the entered values with the readings before another day', async () => {
  const days: Array<string | null> = [];
  worker.use(
    http.get(`${api}/consumptions/references`, ({ request }) => {
      days.push(new URL(request.url).searchParams.get('date'));
      // The first try fails; the entered values have to stay.
      return days.length === 1
        ? HttpResponse.json({ title: 'Error', status: 500 }, { status: 500 })
        : HttpResponse.json([reference(powerMeterId, 450)]);
    }),
  );
  // Without the toasts of the tests before.
  toast.dismiss();
  await render(<Toaster position='top-right' />);
  const { screen } = await renderPage();
  const reading = screen.getByRole('textbox', { name: 'Electricity' });
  await reading.fill('480');
  await screen.getByRole('button', { name: 'Jan 31, 2026' }).click();
  await screen.getByRole('button', { name: /previous month/i }).click();
  await screen.getByRole('button', { name: /December 15th, 2025/ }).click();
  await userEvent.keyboard('{Escape}');

  await page.getByRole('button', { name: 'Try again' }).click();

  await expect.element(screen.getByText('+30 kWh')).toBeVisible();
  await expect.element(page.getByText('The last readings could not be loaded')).not.toBeInTheDocument();
  await expect.element(reading).toHaveValue('480');
  await expect.element(screen.getByRole('button', { name: 'Save entry' })).toBeEnabled();
  await reading.fill('440');
  await screen.getByRole('button', { name: 'Save entry' }).click();
  await expect.element(screen.getByText('Must be at least 450, the last reading')).toBeVisible();
  expect(days).toEqual(['2025-12-15', '2025-12-15']);
});

test('a replacement can be undone after choosing a day before the first reading', async () => {
  worker.use(http.get(`${api}/consumptions/references`, () => HttpResponse.json([])));
  const { screen } = await renderPage();
  const power = screen.getByRole('region', { name: 'Without a room' });
  await power.getByRole('button', { name: 'Options for Electricity' }).click();
  await screen.getByRole('menuitem', { name: 'Meter was replaced' }).click();
  await screen.getByRole('button', { name: 'Jan 31, 2026' }).click();
  await screen.getByRole('button', { name: /previous month/i }).click();
  await screen.getByRole('button', { name: /December 15th, 2025/ }).click();
  // The calendar stays open and covers the first rows.
  await userEvent.keyboard('{Escape}');

  await power.getByRole('button', { name: 'Undo replacement' }).click();
  await expect.element(power.getByText('Last reading of the old meter')).not.toBeInTheDocument();
});

test('the navigation highlights Consumptions on the page below it', async () => {
  await page.viewport(1280, 900);
  onTestFinished(() => page.viewport(414, 896));
  const { screen } = await renderRoute({
    initialEntry: '/space/consumptions/readings',
    overviewRoute,
    preserveAppLayout: true,
    seedQueryClient,
  });
  await expect
    .element(screen.getByRole('link', { name: 'Consumptions' }).first())
    .toHaveAttribute('aria-current', 'page');
  await expect.element(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');
  await expect.element(screen.getByRole('link', { name: 'Limits' })).not.toHaveAttribute('aria-current');
});
