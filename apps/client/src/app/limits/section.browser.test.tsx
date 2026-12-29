import type { LimitsQuery } from '@kijk/api/limits/types';
import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import { expect, test, vi } from 'vite-plus/test';
import { page, userEvent } from 'vite-plus/test/browser';

import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { render } from '@/test/render-space';

import { LimitsSection } from './section';
import type { LimitsView } from './types';

vi.mock('@/app/limits/update-form', () => ({
  LimitUpdateForm: () => <input aria-label='Limit name' defaultValue='Energy budget' />,
}));

test('tells a period without readings from one without consumption', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const periodStart = '2026-12-01T00:00:00Z';
  const limit = {
    period: 'Month',
    active: true,
    isExceeded: false,
    resource: { name: 'Electricity', unit: 'kWh' },
    rooms: [],
    periodStart,
    actualValue: 0,
    limit: 100,
    utilizationPercentage: 0,
    remainingValue: 100,
  };
  client.setQueryData(queryKeys.resources.list('space'), listPage([]));
  client.setQueryData(queryKeys.users.me, { user: { spaces: [{ id: 'space', role: { permissions: [] } }] } });
  client.setQueryData(
    queryKeys.limits.list('space', { page: 1, pageSize: 10 }),
    listPage([
      { ...limit, id: 'unread', name: 'Unread', history: [] },
      { ...limit, id: 'unused', name: 'Unused', history: [{ periodStart, actualValue: 0 }] },
    ]),
  );
  const screen = await render(
    <QueryClientProvider client={client}>
      <TestLimitsSection viewOverride='cards' />
    </QueryClientProvider>,
  );
  const unread = screen.getByRole('listitem').filter({ hasText: 'Unread' });
  const unused = screen.getByRole('listitem').filter({ hasText: 'Unused' });
  await expect.element(unread.getByText('No readings this month')).toBeVisible();
  await expect.element(unread.getByText(/used/)).not.toBeInTheDocument();
  await expect.element(unused.getByText('0% used · 100 remaining')).toBeVisible();
  await screen.unmount();
  client.clear();
});

test('shows the rooms below their limit and which one has reached it', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const periodStart = '2026-12-01T00:00:00Z';
  const room = {
    actualValue: 900,
    history: [{ periodStart, actualValue: 900 }],
    isExceeded: false,
    limit: 1200,
    room: 'Kitchen',
    utilizationPercentage: 75,
  };
  client.setQueryData(queryKeys.resources.list('space'), listPage([]));
  client.setQueryData(queryKeys.users.me, { user: { spaces: [{ id: 'space', role: { permissions: [] } }] } });
  client.setQueryData(
    queryKeys.limits.list('space', { page: 1, pageSize: 10 }),
    listPage([
      {
        active: true,
        actualValue: 4600,
        history: [{ periodStart, actualValue: 4600 }],
        id: 'water',
        isExceeded: false,
        limit: 4700,
        name: 'Water budget',
        period: 'Month',
        periodStart,
        remainingValue: 100,
        resource: { name: 'Water', unit: 'l' },
        rooms: [
          {
            ...room,
            actualValue: 3700,
            isExceeded: true,
            limit: 3500,
            room: 'Bathroom',
            utilizationPercentage: 105.71,
          },
          room,
          { ...room, actualValue: 0, history: [], room: 'Laundry', utilizationPercentage: 0 },
        ],
        utilizationPercentage: 97.87,
      },
    ]),
  );
  const screen = await render(
    <QueryClientProvider client={client}>
      <TestLimitsSection viewOverride='cards' />
    </QueryClientProvider>,
  );

  const rooms = screen.getByRole('list', { name: 'Rooms of Water budget' }).getByRole('listitem');
  await expect.element(rooms.nth(0)).toMatchTextContent(/^Bathroom3,700 \/ 3,500 l/);
  await expect.element(rooms.nth(1)).toMatchTextContent(/^Kitchen900 \/ 1,200 l/);
  await expect.element(rooms.nth(2)).toMatchTextContent(/^Laundry– \/ 1,200 l/);
  await expect.element(screen.getByText('Bathroom reached')).toBeVisible();
  await screen.unmount();
  client.clear();
});

test.each([375, 1280])('switches views and preserves history dialogs at %i px', async (width) => {
  await page.viewport(width, 900);
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(queryKeys.resources.list('space'), listPage([]));
  client.setQueryData(queryKeys.users.me, {
    user: { spaces: [{ id: 'space', isDefault: true, role: { permissions: [SpacePermissions.limits.view] } }] },
  });
  client.setQueryData(
    queryKeys.limits.list('space', { page: 1, pageSize: 10 }),
    listPage([
      {
        id: 'limit',
        name: 'Energy budget',
        period: 'Month',
        active: true,
        isExceeded: true,
        resource: { name: 'Electricity', unit: 'kWh' },
        rooms: [],
        periodStart: '2026-09-01T00:00:00Z',
        actualValue: 120,
        limit: 100,
        utilizationPercentage: 120,
        remainingValue: 0,
        history: [
          {
            periodStart: '2026-09-01T00:00:00Z',
            periodEnd: '2026-10-01T00:00:00Z',
            actualValue: 120,
            isExceeded: true,
            isComplete: false,
          },
          {
            periodStart: '2026-08-01T00:00:00Z',
            periodEnd: '2026-09-01T00:00:00Z',
            actualValue: 150,
            isExceeded: true,
            isComplete: true,
          },
          {
            periodStart: '2026-07-01T00:00:00Z',
            periodEnd: '2026-08-01T00:00:00Z',
            actualValue: 80,
            isExceeded: false,
            isComplete: true,
          },
        ],
      },
    ]),
  );
  const screen = await render(
    <QueryClientProvider client={client}>
      <TestLimitsSection />
    </QueryClientProvider>,
  );

  await expect.element(screen.getByRole('table', { name: 'Consumption limits' })).toBeVisible();
  await expect.element(screen.getByRole('table', { name: 'Consumption limits' })).toMatchTextContent(/20 kWh over/);
  await expect.element(screen.getByRole('columnheader', { name: 'History', exact: true })).not.toBeInTheDocument();
  await expect.element(screen.getByText('Limit reached in 1 of 2 completed recorded periods')).not.toBeInTheDocument();
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  await screen.getByRole('button', { name: 'Display' }).click();
  await expect.element(screen.getByRole('button', { name: 'List' })).toHaveAttribute('aria-pressed', 'true');
  await screen.getByRole('button', { name: 'Cards' }).click();
  await expect.element(screen.getByRole('list', { name: 'Consumption limits' })).toBeVisible();
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  await expect.element(screen.getByRole('table', { name: 'Consumption limits' })).not.toBeInTheDocument();
  await expect.element(screen.getByRole('button', { name: 'Cards' })).toHaveAttribute('aria-pressed', 'true');
  await expect.element(screen.getByText('Limit reached in 1 of 2 completed recorded periods')).not.toBeInTheDocument();
  await openAction(screen, 'History');
  const dialog = screen.getByRole('dialog');
  await expect.element(dialog.getByRole('heading', { name: 'Energy budget history' })).toBeVisible();
  await expect.element(dialog.getByText('150 / 100 kWh')).toBeVisible();
  await expect.element(dialog.getByText('80 / 100 kWh')).toBeVisible();
  await expect.element(dialog.getByText('120 / 100 kWh · In progress')).toBeVisible();
  await screen.rerender(
    <QueryClientProvider client={client}>
      <TestLimitsSection viewOverride='list' />
    </QueryClientProvider>,
  );
  await expect
    .element(screen.getByRole('dialog').getByRole('heading', { name: 'Energy budget history' }))
    .toBeVisible();
  await screen.getByRole('button', { name: 'Close', exact: true }).click();
  await expect.element(screen.getByRole('table', { name: 'Consumption limits' })).toBeVisible();
  await screen.unmount();
  client.clear();
});

test.each([
  { role: 'Admin', permissions: [SpacePermissions.limits.plan], disabled: false },
  { role: 'Member', permissions: [SpacePermissions.limits.view], disabled: true },
  { role: 'Viewer', permissions: [SpacePermissions.limits.view], disabled: true },
])('$role gets limit actions matching its permissions', async ({ permissions, disabled }) => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(queryKeys.resources.list('space'), listPage([]));
  client.setQueryData(queryKeys.users.me, {
    user: { spaces: [{ id: 'space', isDefault: true, role: { permissions } }] },
  });
  client.setQueryData(
    queryKeys.limits.list('space', { page: 1, pageSize: 10 }),
    listPage([
      {
        id: 'limit',
        name: 'Energy budget',
        period: 'Monthly',
        active: true,
        isExceeded: false,
        resource: { name: 'Electricity', unit: 'kWh' },
        rooms: [],
        actualValue: 0,
        limit: 100,
        utilizationPercentage: 0,
        remainingValue: 100,
        history: [],
      },
    ]),
  );
  const screen = await render(
    <QueryClientProvider client={client}>
      <TestLimitsSection />
    </QueryClientProvider>,
  );
  await expect
    .element(screen.getByRole('button', { name: 'Add limit', exact: true }))
    .toHaveProperty('disabled', disabled);
  await screen.getByRole('button', { name: 'Actions for Energy budget' }).click();
  await expect.element(screen.getByRole('menuitem', { name: 'History' })).not.toHaveAttribute('aria-disabled', 'true');
  for (const name of ['Edit', 'Delete']) {
    const isDisabled = () => screen.getByRole('menuitem', { name }).element().getAttribute('aria-disabled') === 'true';
    await expect.poll(isDisabled).toBe(disabled);
  }
  await screen.unmount();
  client.clear();
});

test('preserves an unsaved edit when the view changes', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(queryKeys.resources.list('space'), listPage([]));
  client.setQueryData(queryKeys.users.me, {
    user: { spaces: [{ id: 'space', role: { permissions: [SpacePermissions.limits.plan] } }] },
  });
  client.setQueryData(
    queryKeys.limits.list('space', { page: 1, pageSize: 10 }),
    listPage([
      {
        id: 'limit',
        name: 'Energy budget',
        period: 'Month',
        active: true,
        resource: { name: 'Electricity', unit: 'kWh' },
        rooms: [],
        actualValue: 0,
        limit: 100,
        utilizationPercentage: 0,
        remainingValue: 100,
        history: [],
      },
    ]),
  );
  const screen = await render(
    <QueryClientProvider client={client}>
      <TestLimitsSection />
    </QueryClientProvider>,
  );
  await openAction(screen, 'Edit');
  await screen.getByRole('textbox', { name: 'Limit name' }).fill('Unsaved limit name');
  await screen.rerender(
    <QueryClientProvider client={client}>
      <TestLimitsSection viewOverride='cards' />
    </QueryClientProvider>,
  );
  expect(screen.getByRole('textbox', { name: 'Limit name' }).element()).toHaveProperty('value', 'Unsaved limit name');
  await screen.unmount();
  client.clear();
});

test('deleting a limit requires confirmation and refreshes the list after a 204 response', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity }, mutations: { retry: false } } });
  client.setQueryData(queryKeys.resources.list('space'), listPage([]));
  client.setQueryData(queryKeys.users.me, {
    user: { spaces: [{ id: 'space', isDefault: true, role: { permissions: [SpacePermissions.limits.plan] } }] },
  });
  client.setQueryData(
    queryKeys.limits.list('space', { page: 1, pageSize: 10 }),
    listPage([
      {
        id: 'limit',
        name: 'Energy budget',
        period: 'Monthly',
        active: true,
        isExceeded: false,
        resource: { name: 'Electricity', unit: 'kWh' },
        rooms: [],
        actualValue: 0,
        limit: 100,
        utilizationPercentage: 0,
        remainingValue: 100,
        history: [],
      },
    ]),
  );
  const deleted = vi.fn<() => void>();
  worker.use(
    http.delete('http://localhost:5000/api/spaces/space/limits/limit', () => {
      deleted();
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const screen = await render(
    <QueryClientProvider client={client}>
      <TestLimitsSection />
    </QueryClientProvider>,
  );

  await openAction(screen, 'Delete');
  await expect.element(screen.getByRole('alertdialog')).toBeVisible();
  expect(deleted).not.toHaveBeenCalled();
  await screen.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(deleted).not.toHaveBeenCalled();
  await openAction(screen, 'Delete');
  await screen.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect.element(screen.getByText('No matching consumption limits')).toBeVisible();
  expect(deleted).toHaveBeenCalledOnce();
  await screen.unmount();
  client.clear();
});

async function openAction(screen: Awaited<ReturnType<typeof render>>, name: string) {
  await screen.getByRole('button', { name: 'Actions for Energy budget' }).click();
  await screen.getByRole('menuitem', { name }).click();
}

interface TestLimitsSectionProps {
  viewOverride?: LimitsView;
}

function TestLimitsSection({ viewOverride }: TestLimitsSectionProps) {
  const [view, setView] = useState<LimitsView>('list');
  const [query, setQuery] = useState<import('@kijk/api/limits/types').LimitsQuery>({ page: 1, pageSize: 10 });
  return <LimitsSection query={query} onQueryChange={setQuery} view={viewOverride ?? view} onViewChange={setView} />;
}

test('sorts in the display menu and keeps the filter of a deleted resource removable', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const query = { page: 1, pageSize: 10, resourceId: 'deleted' };
  client.setQueryData(queryKeys.resources.list('space'), listPage([]));
  client.setQueryData(queryKeys.users.me, { user: { spaces: [{ id: 'space', role: { permissions: [] } }] } });
  client.setQueryData(queryKeys.limits.list('space', query), listPage([]));
  const onQueryChange = vi.fn<(query: LimitsQuery) => void>();
  const screen = await render(
    <QueryClientProvider client={client}>
      <LimitsSection view='list' query={query} onQueryChange={onQueryChange} onViewChange={vi.fn<() => void>()} />
    </QueryClientProvider>,
  );

  await screen.getByRole('button', { name: 'Display' }).click();
  await screen.getByRole('combobox', { name: 'Sort by' }).click();
  await screen.getByRole('option', { name: 'Period' }).click();
  expect(onQueryChange).toHaveBeenLastCalledWith({ ...query, sort: 'Period' });
  await userEvent.keyboard('{Escape}');

  await screen.getByRole('button', { name: 'Remove Resource filter' }).click();
  expect(onQueryChange).toHaveBeenLastCalledWith({ ...query, resourceId: undefined });
  await screen.unmount();
  client.clear();
});
