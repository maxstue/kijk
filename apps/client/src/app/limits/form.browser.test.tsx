import type { Limit } from '@kijk/api/limits/types';
import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, test, vi } from 'vite-plus/test';

import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { render } from '@/test/render-space';

import { LimitForm } from './form';

test('limits one room of a resource and resets the room with the resource', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity }, mutations: { retry: false } } });
  client.setQueryData(
    queryKeys.resources.list('space'),
    listPage([
      { id: 'water', name: 'Water', unit: 'l' },
      { id: 'power', name: 'Electricity', unit: 'kWh' },
    ]),
  );
  client.setQueryData(queryKeys.meters.all('space'), [
    { id: 'cold', isArchived: false, name: 'Cold', resourceId: 'water', room: 'Bathroom' },
    { id: 'warm', isArchived: false, name: 'Warm', resourceId: 'water', room: 'Bathroom' },
    { id: 'main', isArchived: false, name: null, resourceId: 'power', room: null },
  ]);
  client.setQueryData(queryKeys.users.me, {
    user: { spaces: [{ id: 'space', role: { permissions: [SpacePermissions.limits.plan] } }] },
  });
  const bodies: unknown[] = [];
  worker.use(
    http.post('http://localhost:5000/api/spaces/space/limits', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({}, { status: 201 });
    }),
  );
  const onClose = vi.fn<() => void>();
  const screen = await render(
    <QueryClientProvider client={client}>
      <LimitForm onClose={onClose} />
    </QueryClientProvider>,
  );
  const select = async (field: string, option: string) => {
    await screen.getByRole('combobox', { name: field }).click();
    await screen.getByRole('option', { name: option }).click();
  };

  await expect.element(screen.getByRole('combobox', { name: 'Room' })).not.toBeInTheDocument();
  await select('Resource', 'Water (l)');
  await select('Room', 'Bathroom');
  await select('Resource', 'Electricity (kWh)');
  await expect.element(screen.getByRole('combobox', { name: 'Room' })).not.toBeInTheDocument();
  await select('Resource', 'Water (l)');
  await expect.element(screen.getByRole('combobox', { name: 'Room' })).toMatchTextContent(/All rooms/);
  await select('Room', 'Bathroom');
  await screen.getByRole('textbox', { name: 'Name' }).fill('Bathroom water');
  await screen.getByLabelText('Limit', { exact: true }).fill('4500');
  await screen.getByRole('button', { name: 'Create limit' }).click();

  await expect.poll(() => onClose.mock.calls.length).toBe(1);
  expect(bodies).toEqual([expect.objectContaining({ limit: 4500, resourceId: 'water', room: 'Bathroom' })]);
  await screen.unmount();
  client.clear();
});

test('keeps the saved room selectable when its meters have moved', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const resource = { id: 'water', name: 'Water', unit: 'l' };
  client.setQueryData(queryKeys.resources.list('space'), listPage([resource]));
  client.setQueryData(queryKeys.meters.all('space'), []);
  client.setQueryData(queryKeys.users.me, {
    user: { spaces: [{ id: 'space', role: { permissions: [SpacePermissions.limits.plan] } }] },
  });
  const limit = { active: true, id: 'limit', limit: 10, name: 'Spa', period: 'Month', resource, room: 'Spa' } as Limit;
  const screen = await render(
    <QueryClientProvider client={client}>
      <LimitForm initialData={limit} onClose={vi.fn<() => void>()} />
    </QueryClientProvider>,
  );
  const room = screen.getByRole('combobox', { name: 'Room' });

  await room.click();
  await screen.getByRole('option', { name: 'All rooms' }).click();
  await room.click();
  await screen.getByRole('option', { name: 'Spa' }).click();

  await expect.element(room).toMatchTextContent(/Spa/);
  await screen.unmount();
  client.clear();
});
