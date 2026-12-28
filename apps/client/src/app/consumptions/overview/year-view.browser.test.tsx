import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import type { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';
import { userEvent } from 'vite-plus/test/browser';

import { Route as appRoute } from '@/routes/_authenticated/_app/route';
import type { Consumption } from '@/shared/types/domain';
import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { openFilter } from '@/test/open-filter';
import { renderRoute } from '@/test/render-route';

const api = 'http://localhost:5000/api/spaces/space';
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

test('hides the single meters of a resource and keeps that for other years', async () => {
  const { router, screen } = await renderYear('/space/consumptions?view=year&year=2026');
  const headers = () =>
    screen
      .getByRole('columnheader')
      .all()
      .map((header) => header.element().textContent);

  await openFilter('Resource');
  await screen.getByRole('menuitemradio', { name: 'Water' }).click();
  await expect.poll(headers).toHaveLength(4);
  await screen.getByRole('button', { name: 'Display' }).click();
  await screen.getByRole('switch', { name: 'Only totals' }).click();
  await expect.poll(headers).toEqual(['Month', 'Totall']);
  await expect.element(screen.getByRole('row', { name: /^January/ })).toMatchTextContent(/^January150$/);

  await screen.getByRole('button', { name: 'Previous year' }).click();
  await expect.poll(() => router.state.location.search).toMatchObject({ onlyTotals: true, year: 2025 });
  // Without a single resource, every column is a total already.
  await expect.element(screen.getByRole('columnheader', { name: /Electricity/ })).toBeVisible();
  await expect.element(screen.getByRole('switch')).not.toBeInTheDocument();
});

test('changes and removes filters with their chips', async () => {
  const { router, screen } = await renderYear('/space/consumptions?view=year&year=2026&resourceId=water');

  await screen.getByRole('button', { name: 'Change Resource filter: Water' }).click();
  await screen.getByRole('menuitemradio', { name: 'Electricity' }).click();
  await expect.poll(() => router.state.location.search).toMatchObject({ resourceId: 'electricity' });

  await screen.getByRole('button', { name: 'Remove Resource filter' }).click();
  await expect.element(screen.getByRole('button', { name: 'Filter', exact: true })).toHaveFocus();
  await expect.element(screen.getByRole('columnheader', { name: /Water/ })).toBeVisible();
  expect(router.state.location.search).not.toHaveProperty('resourceId');
});

test('switches between the month and the year in the display menu', async () => {
  const { router, screen } = await renderYear('/space/consumptions?view=year&year=2026&month=january');

  await screen.getByRole('button', { name: 'Display' }).click();
  await expect
    .element(screen.getByRole('button', { name: 'Year', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  await screen.getByRole('button', { name: 'Month', exact: true }).click();

  await expect.poll(() => router.state.location.search).toMatchObject({ view: 'month', year: 2026 });
  await expect.element(screen.getByRole('table', { name: 'Annual overview' })).not.toBeInTheDocument();
});

test('marks the months that reach a monthly limit', async () => {
  const limit = { active: true, period: 'Month', rooms: [] };
  const january2026 = { actualValue: 85, periodStart: '2026-01-01T00:00:00Z' };
  const { screen } = await renderRoute({
    initialEntry: '/space/consumptions?view=year&year=2026',
    overviewRoute: appRoute,
    seedQueryClient(client) {
      seedQueryClient(client);
      client.setQueryData(
        queryKeys.limits.list('space'),
        listPage([
          { ...limit, id: 'reached', limit: 150, resource: water, history: [{ ...january2026, isExceeded: true }] },
          {
            ...limit,
            id: 'not-reached',
            limit: 91,
            resource: electricity,
            history: [{ ...january2026, isExceeded: false }],
            rooms: [{ history: [{ ...january2026, isExceeded: true }], limit: 80, room: 'Office' }],
          },
        ]),
      );
    },
  });

  const january = screen.getByRole('row', { name: /^January/ });
  await expect.element(january.getByRole('cell').nth(1)).toMatchTextContent(/^150Limit of 150 l reached$/);
  await expect
    .element(january.getByRole('cell').nth(0))
    .toMatchTextContent(/^90Office reached its limit: 85 of 80 kWh$/);
  await expect
    .element(screen.getByText(/^Monthly limit reached\. If gray, only a room reached its own limit\./))
    .toBeVisible();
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

test('records all meters of a resource without leaving the year', async () => {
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
    http.get(`${api}/consumptions/references`, () => HttpResponse.json([])),
    http.get(`${api}/meters`, () => HttpResponse.json(meters)),
    http.get(`${api}/resources`, () => HttpResponse.json(listPage([resource, electricity]))),
    http.post(`${api}/consumptions/readings`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ entries: [], reachedLimits: [] });
    }),
  );
  const { router, screen } = await renderRoute({
    initialEntry: '/space/consumptions?view=year&year=2025',
    overviewRoute: appRoute,
    seedQueryClient(client) {
      seedQueryClient(client);
      allowRecording(client);
      client.setQueryData(queryKeys.consumptions.by('space', '2025'), [
        entry(resource, 'Cold', '2025-01-31', 100),
        entry(electricity, null, '2025-01-31', 100),
      ]);
    },
  });

  await screen.getByRole('button', { name: 'Add Water consumption' }).click();
  await expect.poll(() => screen.getByRole('dialog').getByRole('textbox').all().length).toBe(2);
  await screen.getByRole('textbox', { name: 'Water · Cold' }).fill('5');
  await screen.getByRole('textbox', { name: 'Water · Warm' }).fill('7');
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

describe('cells of the months', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('an empty cell records the resource at the end of its month and returns the focus', async () => {
    const waterId = '11111111-1111-4111-8111-111111111111';
    const meterId = '22222222-2222-4222-8222-222222222221';
    const resource = { ...water, id: waterId };
    const january = entry(resource, null, '2026-01-31', 100);
    const march = { ...entry(resource, null, '2026-03-31', 5), id: 'march' };
    const saved = [january];
    const bodies: unknown[] = [];
    worker.use(
      http.get(`${api}/consumptions`, () => HttpResponse.json(saved)),
      http.get(`${api}/consumptions/years`, () => HttpResponse.json({ years: [2026] })),
      http.get(`${api}/costs`, () => HttpResponse.json([])),
      http.get(`${api}/limits`, () => HttpResponse.json(listPage([]))),
      http.get(`${api}/consumptions/references`, () => HttpResponse.json([])),
      http.get(`${api}/meters`, () =>
        HttpResponse.json([{ id: meterId, isArchived: false, name: null, resourceId: waterId, room: null }]),
      ),
      http.get(`${api}/resources`, () => HttpResponse.json(listPage([resource, electricity]))),
      http.post(`${api}/consumptions/readings`, async ({ request }) => {
        bodies.push(await request.json());
        saved.unshift(march);
        return HttpResponse.json({ entries: [], reachedLimits: [] });
      }),
    );
    const { router, screen } = await renderEditableYear([january]);

    await screen.getByRole('button', { name: 'Add Water consumption for March 2026' }).click();
    await expect.element(screen.getByRole('dialog', { name: 'Add Water consumption' })).toBeVisible();
    await expect.poll(() => screen.getByRole('dialog').getByRole('textbox').all().length).toBe(1);
    await screen.getByRole('textbox').fill('5');
    await screen.getByRole('button', { name: 'Save entry' }).click();

    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
    expect(bodies).toEqual([
      { date: '2026-03-31T00:00:00.000Z', readings: [expect.objectContaining({ meterId, value: 5 })] },
    ]);
    expect(router.state.location.search).toMatchObject({ view: 'year', year: 2026 });
    await expect
      .element(screen.getByRole('link', { name: 'Edit Water consumption for March 2026: 5 l' }))
      .toHaveFocus();
  });

  test('a cell with one entry edits it with the keyboard and keeps the year', async () => {
    const january = entry(electricity, null, '2026-01-31', 90);
    worker.use(
      http.get(`${api}/consumptions`, () => HttpResponse.json([january])),
      http.get(`${api}/consumptions/${january.id}`, () => HttpResponse.json(january)),
      http.get(`${api}/consumptions/references`, () => HttpResponse.json([])),
      http.get(`${api}/meters`, () => HttpResponse.json([])),
      http.get(`${api}/resources`, () => HttpResponse.json(listPage([electricity]))),
    );
    const { router, screen } = await renderEditableYear([january]);

    const link = screen.getByRole('link', { name: 'Edit Electricity consumption for January 2026: 90 kWh' });
    (link.element() as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');

    await expect.poll(() => router.state.location.pathname).toBe(`/space/consumptions/${january.id}`);
    expect(router.state.location.search).toMatchObject({ view: 'year', year: 2026 });
    await expect.element(screen.getByRole('dialog', { name: /^Edit Electricity consumption/ })).toBeVisible();
    const value = screen.getByRole('textbox', { name: 'Meter reading' });
    await expect.element(value).toHaveFocus();
    await userEvent.keyboard('6000');
    await expect.element(value).toHaveValue('6000');
  });

  test('a cell with several entries opens its month', async () => {
    const { router, screen } = await renderEditableYear([
      entry(water, 'Warm', '2026-01-31', 50),
      entry(water, 'Cold', '2026-01-31', 100),
      entry(electricity, null, '2026-01-31', 90),
    ]);

    await screen.getByRole('link', { name: 'Show 2 Water entries for January 2026: 150 l' }).click();

    await expect
      .poll(() => router.state.location)
      .toMatchObject({ pathname: '/space/consumptions', search: { month: 'january', view: 'month', year: 2026 } });
  });

  test('the current month starts with today, and future months are plain text', async () => {
    vi.useFakeTimers({ now: new Date(2026, 10, 12, 9), toFake: ['Date'] });
    worker.use(
      http.get(`${api}/consumptions`, () => HttpResponse.json([])),
      http.get(`${api}/consumptions/references`, () => HttpResponse.json([])),
      http.get(`${api}/meters`, () => HttpResponse.json([])),
      http.get(`${api}/resources`, () => HttpResponse.json(listPage([electricity]))),
    );
    const { screen } = await renderEditableYear([entry(electricity, null, '2026-01-31', 90)]);

    const december = screen.getByRole('row', { name: /^December/ });
    await expect.element(december).toMatchTextContent(/^December–$/);
    await expect.element(december.getByRole('button')).not.toBeInTheDocument();

    await screen.getByRole('button', { name: 'Add Electricity consumption for November 2026' }).click();
    await expect.element(screen.getByRole('dialog').getByRole('button', { name: 'Nov 12, 2026' })).toBeVisible();
  });

  test('the cells of meters name their meter and open the form at its value', async () => {
    const meter = (name: string) => ({
      id: `water-${name}`,
      isArchived: false,
      name,
      resourceId: water.id,
      room: 'Bathroom',
    });
    worker.use(
      http.get(`${api}/consumptions`, () => HttpResponse.json([])),
      http.get(`${api}/consumptions/references`, () => HttpResponse.json([])),
      http.get(`${api}/meters`, () => HttpResponse.json([meter('Cold'), meter('Warm')])),
      http.get(`${api}/resources`, () => HttpResponse.json(listPage([water]))),
    );
    const { screen } = await renderEditableYear([
      entry(water, 'Warm', '2026-01-31', 50),
      entry(water, 'Cold', '2026-01-31', 100),
    ]);

    await expect
      .element(screen.getByRole('link', { name: 'Edit Water (Bathroom · Cold) consumption for January 2026: 100 l' }))
      .toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Add Water consumption for March 2026' })).toBeVisible();

    await screen.getByRole('button', { name: 'Add Water (Bathroom · Warm) consumption for March 2026' }).click();
    await expect.element(screen.getByRole('textbox', { name: 'Water · Warm' })).toHaveFocus();
    await expect.element(screen.getByRole('textbox', { name: 'Water · Cold' })).toBeVisible();
  });

  test('are plain text without the permission to record', async () => {
    const { screen } = await renderYear('/space/consumptions?view=year&year=2026');

    const january = screen.getByRole('row', { name: /^January/ });
    await expect.element(january).toMatchTextContent(/^January90150$/);
    expect(january.getByRole('link').all()).toHaveLength(1);
    await expect.element(screen.getByRole('table').getByRole('button')).not.toBeInTheDocument();
  });

  test('totals are plain text', async () => {
    const { screen } = await renderEditableYear([entry(electricity, null, '2026-01-31', 90)]);

    const total = screen.getByRole('row', { name: /^Total/ });
    await expect.element(total).toMatchTextContent(/^Total90$/);
    expect([...total.getByRole('link').all(), ...total.getByRole('button').all()]).toHaveLength(0);
  });
});

/** Renders 2026 with these entries for a member who can record consumptions. */
function renderEditableYear(consumptions: Consumption[]) {
  return renderRoute({
    initialEntry: '/space/consumptions?view=year&year=2026',
    overviewRoute: appRoute,
    seedQueryClient(client) {
      seedQueryClient(client);
      allowRecording(client);
      client.setQueryData(queryKeys.consumptions.by('space', '2026'), consumptions);
    },
  });
}

function allowRecording(client: QueryClient) {
  client.setQueryData(queryKeys.users.me, {
    status: 'Ready',
    user: {
      id: 'user',
      spaces: [{ id: 'space', isPersonal: true, role: { permissions: [SpacePermissions.consumptions.record] } }],
    },
  });
}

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
