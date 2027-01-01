import * as requests from '@kijk/api/budgets/requests';
import type { Budget } from '@kijk/api/budgets/types';
import { queryKeys } from '@kijk/api/query-keys';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';
import { expect, test, vi } from 'vite-plus/test';
import { userEvent } from 'vite-plus/test/browser';
import { render } from 'vitest-browser-react';

import { Route } from './budgets';

vi.mock('@/shared/hooks/use-space-permission', () => ({ useSpacePermission: () => true }));
vi.mock('@kijk/api/budgets/requests', { spy: true });

test('changing months flushes the pending adjustment for the original month', async ({ onTestFinished }) => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  const save = vi.mocked(requests.setFromMonth).mockResolvedValue({ id: 'saved' } as Budget);
  const category = {
    categoryId: 'games',
    name: 'Games',
    icon: 'tag',
    color: '#16a34a',
    budget: 100,
    budgetVisibility: 'Shared',
    spent: 20,
    pending: 0,
  };
  client.setQueryData(queryKeys.budgets.overview('space', 2026, 10), { categories: [category] });
  client.setQueryData(queryKeys.budgets.overview('space', 2026, 11), { categories: [] });
  const root = createRootRoute({ component: Outlet });
  const auth = createRoute({ getParentRoute: () => root, id: '_authenticated', component: Outlet });
  const app = createRoute({ getParentRoute: () => auth, id: '_app', component: Outlet });
  const space = createRoute({ getParentRoute: () => app, path: '$spaceId', component: Outlet });
  const budgets = createRoute({
    getParentRoute: () => space,
    path: 'finances/budgets',
    component: Route.options.component,
    validateSearch: Route.options.validateSearch,
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/space/finances/budgets?month=10&year=2026&view=budgets'] }),
    routeTree: root.addChildren([auth.addChildren([app.addChildren([space.addChildren([budgets])])])]),
  });
  const screen = await render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  onTestFinished(async () => {
    await screen.unmount();
    client.clear();
  });
  await expect.element(screen.getByRole('button', { name: 'Set budget', exact: true })).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Increase Games budget by €10' })).not.toBeInTheDocument();
  await screen.getByRole('button', { name: 'Quick adjust' }).click();
  await screen.getByRole('button', { name: 'Increase Games budget by €10' }).click();
  expect(save).not.toHaveBeenCalled();
  const next = screen.getByRole('button', { name: 'Next month' });
  next.element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(screen.getByText('No budgets this month')).toBeVisible();
  await expect.element(next).toHaveFocus();
  expect(save).toHaveBeenCalledExactlyOnceWith('space', {
    categoryId: 'games',
    amount: 110,
    active: true,
    visibility: 'Shared',
    validFrom: '2026-10-01',
  });
});
