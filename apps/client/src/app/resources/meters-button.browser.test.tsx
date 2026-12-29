vi.mock('@/shared/hooks/use-active-space', () => ({ useSpaceId: () => 'space' }));
import type { Meter } from '@kijk/api/meters/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, test, vi } from 'vite-plus/test';
import { render } from 'vitest-browser-react';

import type { Resource } from '@/shared/types/domain';
import { worker } from '@/test/mocks/browser';

import { ResourceMetersButton } from './meters-button';

const url = 'http://localhost:5000/api/spaces/space/meters';
const water = { id: 'water', name: 'Water', icon: 'droplets', color: '#3b82f6' } as Resource;

/** Counts like the API: only active meters, and only resources that have one. */
const toCounts = (meters: Meter[]) =>
  [
    ...Map.groupBy(
      meters.filter((meter) => !meter.isArchived),
      (meter) => meter.resourceId,
    ),
  ].map(([resourceId, active]) => ({ activeCount: active.length, resourceId }));

test('adds, renames and archives the meters of one resource', async () => {
  let meters: Meter[] = [
    { id: 'first', resourceId: 'water', name: null, room: null, isArchived: false },
    { id: 'other', resourceId: 'gas', name: 'Boiler', room: null, isArchived: false },
  ];
  worker.use(
    http.get(url, () => HttpResponse.json(meters)),
    http.get(`${url}/counts`, () => HttpResponse.json(toCounts(meters))),
    http.post(url, async ({ request }) => {
      const meter = { ...((await request.json()) as Meter), id: 'second', isArchived: false };
      meters = [...meters, meter];
      return HttpResponse.json(meter);
    }),
    http.put(`${url}/:id`, async ({ params, request }) => {
      const change = (await request.json()) as Partial<Meter>;
      meters = meters.map((meter) =>
        meter.id === params.id ? { ...meter, ...change, room: change.room || null } : meter,
      );
      return HttpResponse.json(meters.find((meter) => meter.id === params.id));
    }),
  );
  const screen = await render(
    <QueryClientProvider client={new QueryClient()}>
      <ResourceMetersButton canManage resource={water} />
    </QueryClientProvider>,
  );

  const openButton = screen.getByRole('button', { name: '1 meter, Water' });
  await openButton.click();
  await expect.element(screen.getByText('Unnamed meter')).toBeVisible();
  await expect.element(screen.getByText('Boiler')).not.toBeInTheDocument();

  await screen.getByRole('button', { name: 'Add meter' }).click();
  await expect.element(screen.getByText('Name is required')).toBeVisible();
  await screen.getByRole('textbox', { name: 'Name' }).fill('Cold');
  await screen.getByRole('textbox', { name: 'Room (optional)' }).fill('Bathroom');
  await screen.getByRole('button', { name: 'Add meter' }).click();
  const bathroom = screen.getByRole('region', { name: 'Bathroom' });
  await expect.element(bathroom.getByText('Cold')).toBeVisible();
  // Ready for the next meter of the same room.
  await expect.element(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('');
  await expect.element(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  await expect.element(screen.getByRole('textbox', { name: 'Room (optional)' })).toHaveValue('Bathroom');

  await screen.getByRole('button', { name: 'Edit Unnamed meter' }).click();
  await screen.getByRole('textbox', { name: 'Name' }).first().fill('Garden');
  await screen.getByRole('button', { name: 'Save' }).click();
  await expect.element(screen.getByRole('region', { name: 'Without a room' }).getByText('Garden')).toBeVisible();

  await screen.getByRole('button', { name: 'Archive Bathroom · Cold' }).click();
  await expect.element(bathroom.getByText('Archived')).toBeVisible();
  await screen.getByRole('button', { name: 'Restore Bathroom · Cold' }).click();
  await expect.element(bathroom.getByText('Archived')).not.toBeInTheDocument();
});

test('shows the number of meters without the permission to manage them', async () => {
  const onList = vi.fn<() => void>();
  worker.use(
    http.get(`${url}/counts`, () => HttpResponse.json([{ activeCount: 1, resourceId: 'water' }])),
    http.get(url, () => {
      onList();
      return HttpResponse.json([]);
    }),
  );
  const screen = await render(
    <QueryClientProvider client={new QueryClient()}>
      <ResourceMetersButton canManage={false} resource={water} />
    </QueryClientProvider>,
  );

  const button = screen.getByRole('button', { name: '1 meter, Water' });
  await expect.element(button).toBeVisible();
  await expect.element(button).toBeDisabled();
  expect(onList).not.toHaveBeenCalled();
});

test('offers to add a meter when the resource has none', async () => {
  worker.use(
    http.get(url, () => HttpResponse.json([])),
    http.get(`${url}/counts`, () => HttpResponse.json([])),
  );
  const screen = await render(
    <QueryClientProvider client={new QueryClient()}>
      <ResourceMetersButton canManage resource={water} />
    </QueryClientProvider>,
  );

  await screen.getByRole('button', { name: 'Add meter, Water' }).click();

  await expect.element(screen.getByRole('heading', { name: 'Water meters' })).toBeVisible();
  await expect.element(screen.getByText('No meters yet.', { exact: false })).toBeVisible();
});

test('offers another try when the meters cannot be loaded', async () => {
  let isAvailable = false;
  worker.use(
    http.get(`${url}/counts`, () => HttpResponse.json([{ activeCount: 1, resourceId: 'water' }])),
    http.get(url, () =>
      isAvailable
        ? HttpResponse.json([{ id: 'first', resourceId: 'water', name: 'Cold', room: null, isArchived: false }])
        : new HttpResponse(null, { status: 500 }),
    ),
  );
  const screen = await render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ResourceMetersButton canManage resource={water} />
    </QueryClientProvider>,
  );

  await screen.getByRole('button', { name: '1 meter, Water' }).click();
  await expect.element(screen.getByRole('alert')).toBeVisible();
  isAvailable = true;
  await screen.getByRole('button', { name: 'Try again' }).click();

  await expect.element(screen.getByText('Cold')).toBeVisible();
});
