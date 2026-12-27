import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { render } from '@/test/render-space';

import { Dashboard } from './dashboard';

const period = { month: 9, year: 2026 };
let client: QueryClient;

function signIn(userId: string) {
  client.setQueryData(queryKeys.users.me, {
    user: { id: userId, spaces: [{ id: 'space', role: { permissions: [] } }] },
  });
}

interface Props {
  spaceId?: string;
}

function TestDashboard({ spaceId = 'space' }: Props) {
  return (
    <QueryClientProvider client={client}>
      <Dashboard
        {...period}
        spaceId={spaceId}
        view='consumption'
        onChange={() => undefined}
        onResourceChange={() => undefined}
        onViewChange={() => undefined}
      />
    </QueryClientProvider>
  );
}

type Screen = Awaited<ReturnType<typeof render>>;
const region = (screen: Screen, name: string) => screen.getByRole('region', { exact: true, name });
const item = (screen: Screen, name: string) => screen.getByRole('menuitemcheckbox', { name });

beforeEach(() => {
  localStorage.clear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  signIn('user');
  client.setQueryData(queryKeys.users.features, { finances: true });
  for (const spaceId of ['space', 'other']) {
    client.setQueryData(queryKeys.dashboard.consumptions(spaceId, 2026), []);
    client.setQueryData(queryKeys.dashboard.limits(spaceId, 2026, 9), []);
    client.setQueryData(queryKeys.dashboard.budgets(spaceId, 2026, 9), []);
    client.setQueryData(queryKeys.dashboard.finances(spaceId, 2026), []);
  }
});

afterEach(() => client.clear());

test('remembers a consumption view, does not query hidden sections and resets to the default', async () => {
  const first = await render(<TestDashboard />);
  await first.getByRole('button', { name: 'Customize dashboard' }).click();
  await expect.element(first.getByRole('menu')).toHaveAccessibleDescription('Saved in this browser only.');
  await item(first, 'Finances').click();
  await item(first, 'Budgets').click();
  await expect.element(region(first, 'Finances')).not.toBeInTheDocument();
  await expect.element(region(first, 'Budgets')).not.toBeInTheDocument();
  await first.unmount();

  client.removeQueries({ queryKey: queryKeys.dashboard.finances('space', 2026) });
  client.removeQueries({ queryKey: queryKeys.dashboard.budgets('space', 2026, 9) });
  const second = await render(<TestDashboard />);
  await expect.element(region(second, 'Consumptions')).toBeVisible();
  await expect.element(region(second, 'Finances')).not.toBeInTheDocument();
  expect(client.getQueryState(queryKeys.dashboard.finances('space', 2026))).toBeUndefined();
  expect(client.getQueryState(queryKeys.dashboard.budgets('space', 2026, 9))).toBeUndefined();

  await second.getByRole('button', { name: 'Customize dashboard' }).click();
  await second.getByRole('menuitem', { name: 'Reset to default' }).click();
  await expect.element(region(second, 'Finances')).toBeVisible();
  await expect.element(region(second, 'Budgets')).toBeVisible();
});

test('hides the hint at missing entries together with the consumptions', async () => {
  client.setQueryData(queryKeys.users.me, {
    user: { id: 'user', spaces: [{ id: 'space', role: { permissions: [SpacePermissions.consumptions.record] } }] },
  });
  client.setQueryData(queryKeys.dashboard.missingEntries('space'), {
    meters: [{ id: 'gas', resourceName: 'Gas' }],
    month: 8,
    year: 2026,
  });
  const screen = await render(<TestDashboard />);
  await expect.element(region(screen, 'Missing entries')).toBeVisible();
  await screen.getByRole('button', { name: 'Customize dashboard' }).click();
  await item(screen, 'Consumptions').click();
  await expect.element(region(screen, 'Missing entries')).not.toBeInTheDocument();
});

test('shows only finances and keeps the last section', async () => {
  const screen = await render(<TestDashboard />);
  await screen.getByRole('button', { name: 'Customize dashboard' }).click();
  for (const name of ['Consumptions', 'Limits', 'Budgets']) {
    await item(screen, name).click();
  }
  await expect.element(region(screen, 'Finances')).toBeVisible();
  await expect.element(region(screen, 'Consumptions')).not.toBeInTheDocument();
  await expect.element(item(screen, 'Finances')).toHaveAttribute('aria-disabled', 'true');
});

test('another space or user keeps its own sections', async () => {
  const screen = await render(<TestDashboard />);
  await screen.getByRole('button', { name: 'Customize dashboard' }).click();
  await item(screen, 'Limits').click();
  await expect.element(region(screen, 'Limits')).not.toBeInTheDocument();
  await screen.rerender(<TestDashboard spaceId='other' />);
  await expect.element(region(screen, 'Limits')).toBeVisible();
  await screen.rerender(<TestDashboard />);
  await expect.element(region(screen, 'Limits')).not.toBeInTheDocument();
  await screen.unmount();

  signIn('someone-else');
  const other = await render(<TestDashboard />);
  await expect.element(region(other, 'Limits')).toBeVisible();
});

test('falls back to the available sections when finances are switched off', async () => {
  localStorage.setItem('kijk-dashboard-hidden:user', JSON.stringify({ space: ['consumptions', 'limits'] }));
  client.setQueryData(queryKeys.users.features, { finances: false });
  const screen = await render(<TestDashboard />);
  await expect.element(region(screen, 'Consumptions')).toBeVisible();
  await expect.element(region(screen, 'Limits')).toBeVisible();
  await screen.getByRole('button', { name: 'Customize dashboard' }).click();
  await expect.element(item(screen, 'Finances')).not.toBeInTheDocument();
  await item(screen, 'Limits').click();
  await expect.element(region(screen, 'Limits')).not.toBeInTheDocument();
  await expect.element(region(screen, 'Consumptions')).toBeVisible();
});

test('an unreadable preference shows the default', async () => {
  localStorage.setItem('kijk-dashboard-hidden:user', '{invalid');
  const screen = await render(<TestDashboard />);
  for (const name of ['Consumptions', 'Limits', 'Budgets', 'Finances']) {
    await expect.element(region(screen, name)).toBeVisible();
  }
});

test('a failed feature request keeps the finance choice recoverable', async () => {
  localStorage.setItem('kijk-dashboard-hidden:user', JSON.stringify({ space: ['consumptions', 'limits', 'finances'] }));
  client.removeQueries({ queryKey: queryKeys.users.features });
  await client
    .fetchQuery({ queryFn: () => Promise.reject(new Error('Unavailable')), queryKey: queryKeys.users.features })
    .catch(() => undefined);
  const screen = await render(<TestDashboard />);
  await expect.element(region(screen, 'Budgets').getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Customize dashboard' })).toBeVisible();
});

test('keeps a choice made in another tab when the space is customized further', async () => {
  const screen = await render(<TestDashboard />);
  await expect.element(region(screen, 'Limits')).toBeVisible();
  localStorage.setItem('kijk-dashboard-hidden:user', JSON.stringify({ other: ['limits'] }));
  window.dispatchEvent(new StorageEvent('storage', { key: 'kijk-dashboard-hidden:user' }));
  await screen.rerender(<TestDashboard spaceId='other' />);
  await expect.element(region(screen, 'Limits')).not.toBeInTheDocument();
  await screen.getByRole('button', { name: 'Customize dashboard' }).click();
  await item(screen, 'Budgets').click();
  await expect.element(region(screen, 'Budgets')).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem('kijk-dashboard-hidden:user')!)).toEqual({ other: ['limits', 'budgets'] });
});
