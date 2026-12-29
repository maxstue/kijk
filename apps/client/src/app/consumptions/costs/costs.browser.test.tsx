import type { Cost } from '@kijk/api/costs/types';
import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { http, HttpResponse } from 'msw';
import { expect, test } from 'vite-plus/test';

import { Route as appRoute } from '@/routes/_authenticated/_app/route';
import type { Consumption } from '@/shared/types/domain';
import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { renderRoute } from '@/test/render-route';

const url = 'http://localhost:5000/api/spaces/space/costs';
const power = { id: 'power', name: 'Electricity', unit: 'kWh', icon: 'zap', color: '#f59e0b' };
const water = { id: 'water', name: 'Water', unit: 'l', icon: 'droplets', color: '#3b82f6' };

test('adds the bill of the shown month', async () => {
  const bodies: unknown[] = [];
  worker.use(
    http.get(url, () => HttpResponse.json([cost(power, '2026-11', '2026-11', 63.55, 210)])),
    http.post(url, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(cost(power, '2026-11', '2026-11', 63.55, 210));
    }),
  );
  const { screen } = await renderPage('view=month&month=november&year=2026', []);
  const row = screen.getByRole('button', { name: /^Electricity/ });

  await row.click();
  await screen.getByRole('button', { name: 'Add cost' }).click();
  // A monthly bill only asks for its month.
  await expect.element(screen.getByRole('checkbox', { name: 'Covers several months' })).not.toBeChecked();
  await expect.element(screen.getByRole('group', { name: 'Last month' })).not.toBeInTheDocument();
  await screen.getByRole('button', { name: 'Save cost' }).click();
  await expect.element(screen.getByText('Enter an amount')).toBeVisible();
  await screen.getByRole('textbox', { name: 'Amount' }).fill('63,55');
  await screen.getByRole('button', { name: 'Save cost' }).click();

  await expect.element(row).toMatchTextContent(/63,55\s€ · Ø 0,3026\s€\/kWh/);
  expect(bodies).toEqual([
    { amount: 63.55, firstMonth: '2026-11-01', lastMonth: '2026-11-01', note: '', resourceId: 'power' },
  ]);
});

test('asks for the resource when the year shows all of them', async () => {
  worker.use(http.get(url, () => HttpResponse.json([])));
  const { screen } = await renderPage('view=year&year=2026', []);

  await screen.getByRole('button', { name: 'Add cost' }).click();
  await screen.getByRole('button', { name: 'Save cost' }).click();

  await expect
    .element(screen.getByRole('dialog').getByRole('paragraph').filter({ hasText: 'Select a resource' }))
    .toBeVisible();
});

test('points a month to the longer bill it belongs to', async () => {
  const { screen } = await renderPage('view=month&month=november&year=2026', [
    cost(power, '2026-01', '2026-12', 750, 2500),
  ]);

  await screen.getByRole('button', { name: /^Electricity/ }).click();
  await expect.element(screen.getByText(/included in the bill for Jan\s–\sDec 2026/)).toBeVisible();
  await expect.element(screen.getByText(/750,00/)).not.toBeInTheDocument();
  await expect.element(screen.getByRole('button', { name: 'Add cost' })).not.toBeInTheDocument();
});

test('sums the costs of a year and compares complete years', async () => {
  const { screen } = await renderPage('view=year&year=2026', [
    cost(power, '2026-01', '2026-12', 750, 2500),
    cost(water, '2026-01', '2026-02', 20, 5000),
    cost(power, '2025-01', '2025-12', 600, 2400),
    cost(water, '2025-01', '2025-12', 100, 30_000),
  ]);

  await expect
    .element(screen.getByRole('row', { name: /^Cost 750/ }))
    .toMatchTextContent(/^Cost750,00\s€20,00\s€2 of 12 months$/);
  await expect.element(screen.getByRole('row', { name: /^Ø per unit/ })).toMatchTextContent(/0,30\s€0,004\s€$/);
  await expect.element(screen.getByRole('row', { name: /^Cost vs\. 2025/ })).toMatchTextContent(/2025\+25%–$/);
  await expect.poll(() => screen.getByRole('region', { name: 'Costs' }).getByRole('listitem').all().length).toBe(2);
});

test('edits the period of a bill and deletes it', async () => {
  const requests: unknown[] = [];
  const bill = cost(power, '2026-01', '2026-02', 750, 2500);
  worker.use(
    http.get(url, () => HttpResponse.json(requests.length === 2 ? [] : [bill])),
    http.put(`${url}/:id`, async ({ request }) => {
      requests.push(await request.json());
      return HttpResponse.json(bill);
    }),
    http.delete(`${url}/:id`, ({ params }) => {
      requests.push(params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { screen } = await renderPage('view=year&year=2026', [bill]);

  await openMenu(screen, 'Edit');
  const first = screen.getByRole('group', { name: 'First month' });
  const last = screen.getByRole('group', { name: 'Last month' });
  await last.getByRole('button', { name: 'Previous month' }).click();
  await last.getByRole('button', { name: 'Previous month' }).click();
  await screen.getByRole('button', { name: 'Save cost' }).click();
  await expect.element(screen.getByText('Must not be before the first month')).toBeVisible();
  // The end follows a later start.
  await first.getByRole('button', { name: 'Next month' }).click();
  await expect.element(last.getByText('February 2026')).toBeVisible();
  await screen.getByRole('button', { name: 'Save cost' }).click();
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();

  await openMenu(screen, 'Delete');
  await screen.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect.element(screen.getByText('No costs in 2026.')).toBeVisible();
  expect(requests).toEqual([{ amount: 750, firstMonth: '2026-02-01', lastMonth: '2026-02-01', note: '' }, bill.id]);
});

test('turns a longer bill into a monthly one', async () => {
  const bodies: unknown[] = [];
  const bill = cost(power, '2026-01', '2026-12', 750, 2500);
  worker.use(
    http.get(url, () => HttpResponse.json([bill])),
    http.put(`${url}/:id`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(bill);
    }),
  );
  const { screen } = await renderPage('view=year&year=2026', [bill]);

  await openMenu(screen, 'Edit');
  await screen.getByRole('checkbox', { name: 'Covers several months' }).click();
  await screen.getByRole('group', { name: 'Month' }).getByRole('button', { name: 'Next month' }).click();
  await screen.getByRole('button', { name: 'Save cost' }).click();

  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  expect(bodies).toEqual([{ amount: 750, firstMonth: '2026-02-01', lastMonth: '2026-02-01', note: '' }]);
});

test('has no average price while the consumption is incomplete and shows more than a year', async () => {
  const { screen } = await renderPage('view=year&year=2026', [
    cost(power, '2025-10', '2026-09', 700, 2000),
    cost(power, '2026-10', '2026-12', 200, null),
  ]);

  await expect.element(screen.getByRole('row', { name: /^Cost 900/ })).toMatchTextContent(/^Cost900,00\s€15 months$/);
  await expect.element(screen.getByRole('row', { name: /^Ø per unit/ })).toMatchTextContent(/–$/);
  await expect
    .element(screen.getByRole('listitem').filter({ hasText: '200,00' }))
    .toMatchTextContent(/Consumption incomplete/);
});

test('members who only view consumptions cannot change costs', async () => {
  const { screen } = await renderPage('view=year&year=2026', [cost(power, '2026-01', '2026-12', 750, 2500)], []);

  await expect.element(screen.getByRole('region', { name: 'Costs' })).toMatchTextContent(/750,00/);
  await expect.element(screen.getByRole('button', { name: 'Add cost' })).not.toBeInTheDocument();
  await expect.element(screen.getByRole('button', { name: /^Actions for the cost of/ })).not.toBeInTheDocument();
});

async function openMenu(screen: Awaited<ReturnType<typeof renderPage>>['screen'], item: string) {
  await screen.getByRole('button', { name: /^Actions for the cost of Electricity/ }).click();
  await screen.getByRole('menuitem', { name: item }).click();
}

function cost(
  resource: Cost['resource'],
  firstMonth: string,
  lastMonth: string,
  amount: number,
  consumption: number | null,
): Cost {
  return {
    amount,
    consumption,
    firstMonth: `${firstMonth}-01`,
    id: `${resource.id}-${firstMonth}`,
    lastMonth: `${lastMonth}-01`,
    note: null,
    resource,
  };
}

function entry(resource: Consumption['resource'], date: string): Consumption {
  return {
    id: `${resource.id}-${date}`,
    resource,
    meter: { id: resource.id, name: null, room: null },
    name: resource.name,
    description: null,
    date: `${date}T00:00:00Z`,
    value: 210,
    valueType: 'Relative',
    startsNewMeterSegment: false,
    calculatedConsumption: 210,
    calculatedMeterReading: null,
  };
}

function renderPage(search: string, costs: Cost[], permissions: string[] = [SpacePermissions.consumptions.record]) {
  return renderRoute({
    initialEntry: `/space/consumptions?${search}`,
    overviewRoute: appRoute,
    seedQueryClient: (client) => {
      client.setQueryData(queryKeys.users.me, {
        status: 'Ready',
        user: { id: 'user', spaces: [{ id: 'space', isPersonal: true, role: { permissions } }] },
      });
      const entries = [entry(power, '2026-11-30'), entry(water, '2026-11-30')];
      client.setQueryData(queryKeys.consumptions.by('space', '2026'), entries);
      client.setQueryData(queryKeys.consumptions.by('space', '2025'), []);
      client.setQueryData(queryKeys.consumptions.stats('space', '2026', 'november'), {
        stats: [power, water].map((resource) => ({
          resource,
          monthTotal: 210,
          dailyAverage: null,
          previousMonthChange: null,
          previousYearChange: null,
        })),
      });
      client.setQueryData(queryKeys.consumptions.years('space'), { years: [2026, 2025] });
      client.setQueryData(queryKeys.costs.all('space'), costs);
      client.setQueryData(queryKeys.limits.list('space'), listPage([]));
      client.setQueryData(queryKeys.resources.list('space'), listPage([power, water]));
    },
  });
}
