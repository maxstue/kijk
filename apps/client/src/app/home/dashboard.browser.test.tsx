import { queryKeys } from '@kijk/api/query-keys';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, test, vi } from 'vite-plus/test';
import { userEvent } from 'vite-plus/test/browser';

import { render } from '@/test/render-space';

import { Dashboard } from './dashboard';

test('disabled finances stay unmounted while consumption zero and empty limits remain distinct', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(queryKeys.users.me, { user: { spaces: [{ id: 'space', role: { permissions: [] } }] } });
  client.setQueryData(queryKeys.users.features, { finances: false });
  client.setQueryData(queryKeys.dashboard.consumptions('space', 2026), [
    { resourceId: 'energy', name: 'Electricity', unit: 'kWh', month: 9, value: 0, meterReading: 0, descriptions: [] },
  ]);
  client.setQueryData(queryKeys.dashboard.limits('space', 2026, 9), []);
  const change = vi.fn<(period: { year: number; month: number }) => void>();
  const screen = await render(
    <QueryClientProvider client={client}>
      <Dashboard
        view='meter'
        onResourceChange={() => undefined}
        onViewChange={() => undefined}
        spaceId='space'
        year={2026}
        month={9}
        onChange={change}
      />
    </QueryClientProvider>,
  );
  await expect.element(screen.getByRole('figure', { name: 'Sep 2026 highlighted in kWh' })).toBeVisible();
  await expect.element(screen.getByRole('cell', { name: '0', exact: true })).toBeInTheDocument();
  await expect.element(screen.getByText('No limits close to their threshold.')).toBeVisible();
  expect(client.getQueryState(queryKeys.dashboard.finances('space', 2026))).toBeUndefined();
  await screen.getByRole('button', { name: 'Previous month' }).click();
  expect(change).toHaveBeenCalledWith({ year: 2026, month: 8 });
  await screen.unmount();
  client.clear();
});

test('explains a missing meter reading below the chart instead of replacing it', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(queryKeys.users.me, { user: { spaces: [{ id: 'space', role: { permissions: [] } }] } });
  client.setQueryData(queryKeys.users.features, { finances: false });
  client.setQueryData(queryKeys.dashboard.consumptions('space', 2026), [
    { resourceId: 'water', name: 'Water', unit: 'm³', month: 9, value: 7, meterReading: null, descriptions: [] },
  ]);
  client.setQueryData(queryKeys.dashboard.limits('space', 2026, 9), []);
  const screen = await render(
    <QueryClientProvider client={client}>
      <Dashboard
        view='meter'
        onResourceChange={() => undefined}
        onViewChange={() => undefined}
        spaceId='space'
        year={2026}
        month={9}
        onChange={() => undefined}
      />
    </QueryClientProvider>,
  );
  await expect.element(screen.getByRole('figure', { name: 'Sep 2026 highlighted in m³' })).toBeVisible();
  await expect.element(screen.getByText(/No meter reading for this year/)).toBeVisible();
  await screen.unmount();
  client.clear();
});

test('marks months with descriptions and shows them in the tooltip', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(queryKeys.users.me, { user: { spaces: [{ id: 'space', role: { permissions: [] } }] } });
  client.setQueryData(queryKeys.users.features, { finances: false });
  const row = { resourceId: 'energy', name: 'Electricity', unit: 'kWh', color: '#eab308', meterReading: null };
  client.setQueryData(queryKeys.dashboard.consumptions('space', 2025), [
    { ...row, month: 5, value: 180, descriptions: ['New fridge', 'Guests'] },
    { ...row, month: 3, value: 230, descriptions: ['Heater on'] },
    { ...row, month: 4, value: 210, descriptions: [] },
    { ...row, resourceId: 'water', name: 'Water', unit: 'm³', month: 6, value: 7, descriptions: ['Pool filled'] },
  ]);
  client.setQueryData(queryKeys.dashboard.consumptions('space', 2024), [
    { ...row, month: 5, value: 200, descriptions: ['Last year'] },
  ]);
  client.setQueryData(queryKeys.dashboard.limits('space', 2025, 9), []);
  const screen = await render(
    <QueryClientProvider client={client}>
      <Dashboard
        view='consumption'
        onResourceChange={() => undefined}
        onViewChange={() => undefined}
        spaceId='space'
        year={2025}
        month={9}
        onChange={() => undefined}
      />
    </QueryClientProvider>,
  );
  const chart = screen.getByRole('img', { name: 'January to December 2025, kWh' });
  await expect.element(chart).toBeVisible();
  const markers = chart.element().querySelectorAll('circle[r="5"]');
  expect(markers).toHaveLength(2);
  await expect
    .element(screen.getByRole('list', { name: 'Legend' }))
    .toMatchTextContent(/^20252024Month with a description$/);
  await expect.element(screen.getByText('New fridge')).not.toBeInTheDocument();
  await userEvent.hover(markers[1], { force: true });
  await expect.element(screen.getByText('New fridge')).toBeVisible();
  await expect.element(screen.getByText('Guests')).toBeVisible();
  await expect.element(screen.getByText('Heater on')).not.toBeInTheDocument();
  await screen.unmount();
  client.clear();
});

test('compares the average per day with the previous year', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(queryKeys.users.me, { user: { spaces: [{ id: 'space', role: { permissions: [] } }] } });
  client.setQueryData(queryKeys.users.features, { finances: false });
  const row = { resourceId: 'energy', name: 'Electricity', unit: 'kWh', meterReading: null, descriptions: [] };
  client.setQueryData(queryKeys.dashboard.consumptions('space', 2025), [
    { ...row, month: 1, value: 0, dailyAverage: null },
    { ...row, month: 2, value: 280, dailyAverage: 10 },
  ]);
  client.setQueryData(queryKeys.dashboard.consumptions('space', 2024), [
    { ...row, month: 2, value: 261, dailyAverage: 9 },
  ]);
  client.setQueryData(queryKeys.dashboard.limits('space', 2025, 2), []);
  const change = vi.fn<(view: string) => void>();
  const screen = await render(
    <QueryClientProvider client={client}>
      <Dashboard
        view='daily'
        onResourceChange={() => undefined}
        onViewChange={change}
        spaceId='space'
        year={2025}
        month={2}
        onChange={() => undefined}
      />
    </QueryClientProvider>,
  );
  await expect.element(screen.getByRole('img', { name: 'January to December 2025, kWh per day' })).toBeVisible();
  await expect.element(screen.getByRole('row', { name: 'Feb ~10 ~9', exact: true })).toBeInTheDocument();
  await expect.element(screen.getByRole('row', { name: 'Jan No data No data', exact: true })).toBeInTheDocument();
  await expect.element(screen.getByRole('list', { name: 'Legend' })).toMatchTextContent(/^20252024$/);
  await userEvent.hover(screen.getByRole('img', { name: 'January to December 2025, kWh per day' }), {
    position: { x: 100, y: 150 },
  });
  await expect.element(screen.getByText('~10 kWh per day')).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Per day' })).toHaveAttribute('aria-pressed', 'true');
  await screen.getByRole('button', { name: 'Consumption', exact: true }).click();
  expect(change).toHaveBeenCalledWith('consumption');

  client.setQueryData(queryKeys.dashboard.consumptions('space', 2025), [
    { ...row, month: 1, value: 0, dailyAverage: null, descriptions: ['Moved in'] },
  ]);
  await expect.element(screen.getByText(/No daily average for this year/)).toBeVisible();
  // The first entry has a description, but no average to mark in the chart.
  await expect.element(screen.getByRole('list', { name: 'Legend' })).toMatchTextContent(/^20252024$/);
  await screen.unmount();
  client.clear();
});

test('an empty year offers recording instead of chart controls', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(queryKeys.users.me, {
    user: { spaces: [{ id: 'space', role: { permissions: ['consumptions:record'] } }] },
  });
  client.setQueryData(queryKeys.users.features, { finances: false });
  client.setQueryData(queryKeys.dashboard.consumptions('space', 2026), []);
  client.setQueryData(queryKeys.dashboard.limits('space', 2026, 9), []);
  const screen = await render(
    <QueryClientProvider client={client}>
      <Dashboard
        view='consumption'
        onResourceChange={() => undefined}
        onViewChange={() => undefined}
        spaceId='space'
        year={2026}
        month={9}
        onChange={() => undefined}
      />
    </QueryClientProvider>,
  );
  await expect
    .element(screen.getByRole('button', { name: 'Add consumption' }))
    .toHaveAttribute('href', '/space/consumptions/readings?month=september&year=2026');
  await expect.element(screen.getByRole('combobox', { name: 'Resource' })).not.toBeInTheDocument();

  client.setQueryData(queryKeys.users.me, { user: { spaces: [{ id: 'space', role: { permissions: [] } }] } });
  await expect.element(screen.getByRole('button', { name: 'Add consumption' })).not.toBeInTheDocument();
  await expect.element(screen.getByText('No consumption data for this year.')).toBeVisible();
  await screen.unmount();
  client.clear();
});

test('a failed section leaves other sections usable and does not appear empty', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(queryKeys.users.me, { user: { spaces: [{ id: 'space', role: { permissions: [] } }] } });
  client.setQueryData(queryKeys.users.features, { finances: false });
  client.setQueryData(queryKeys.dashboard.limits('space', 2026, 9), []);
  await client
    .fetchQuery({
      queryKey: queryKeys.dashboard.consumptions('space', 2026),
      queryFn: () => Promise.reject(new Error('Unavailable')),
    })
    .catch(() => undefined);
  const screen = await render(
    <QueryClientProvider client={client}>
      <Dashboard
        view='meter'
        onResourceChange={() => undefined}
        onViewChange={() => undefined}
        spaceId='space'
        year={2026}
        month={9}
        onChange={() => undefined}
      />
    </QueryClientProvider>,
  );
  await expect.element(screen.getByRole('alert')).toBeVisible();
  expect(screen.getByRole('alert').element().textContent).toContain('Could not load this section.');
  await expect.element(screen.getByText('No limits close to their threshold.')).toBeVisible();
  await screen.unmount();
  client.clear();
});

test('shows the limits of the API and names periods longer than the month', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(queryKeys.users.me, { user: { spaces: [{ id: 'space', role: { permissions: [] } }] } });
  client.setQueryData(queryKeys.users.features, { finances: false });
  client.setQueryData(queryKeys.dashboard.consumptions('space', 2025), []);
  const limit = { actualValue: 97, overrun: 7, percentage: 107.78, remaining: 0, threshold: 90, unit: 'l' };
  client.setQueryData(queryKeys.dashboard.limits('space', 2025, 9), [
    { ...limit, id: 'year', name: 'Yearly', period: 'Year', periodStart: '2025-01-01T00:00:00Z' },
    { ...limit, id: 'quarter', name: 'Quarterly', period: 'Quarter', periodStart: '2025-07-01T00:00:00Z' },
    { ...limit, id: 'month', name: 'Monthly', period: 'Month', periodStart: '2025-09-01T00:00:00Z' },
    {
      ...limit,
      id: 'zero',
      name: 'Zero allowance',
      overrun: 97,
      percentage: null,
      period: 'Month',
      periodStart: '2025-09-01T00:00:00Z',
      threshold: 0,
    },
  ]);
  const screen = await render(
    <QueryClientProvider client={client}>
      <Dashboard
        view='meter'
        onResourceChange={() => undefined}
        onViewChange={() => undefined}
        spaceId='space'
        year={2025}
        month={9}
        onChange={() => undefined}
      />
    </QueryClientProvider>,
  );
  const items = screen.getByRole('region', { name: 'Limits' }).getByRole('article');
  await expect.element(items.nth(0)).toMatchTextContent(/^Yearly2025.*7 l over/);
  await expect.element(items.nth(1)).toMatchTextContent(/^QuarterlyQ3 2025/);
  await expect.element(items.nth(2)).toMatchTextContent(/^Monthly97/);
  await expect.element(items.nth(3)).toMatchTextContent(/97 l over$/);
  await screen.unmount();
  client.clear();
});
