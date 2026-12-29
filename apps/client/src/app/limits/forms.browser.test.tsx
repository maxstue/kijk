import type { Limit } from '@kijk/api/limits/types';
import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, test, vi } from 'vite-plus/test';

import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { render } from '@/test/render-space';

import { LimitCreateForm } from './create-form';
import { LimitUpdateForm } from './update-form';

const water = { id: 'water', name: 'Water', unit: 'l' };
const meters = [
  { id: 'cold', isArchived: false, name: 'Cold', resourceId: 'water', room: 'Bathroom' },
  { id: 'warm', isArchived: false, name: 'Warm', resourceId: 'water', room: 'bathroom' },
  { id: 'sink', isArchived: false, name: 'Sink', resourceId: 'water', room: 'Kitchen' },
  { id: 'main', isArchived: false, name: null, resourceId: 'power', room: null },
];

test('fills the total with the sum of the rooms until it is changed', async () => {
  const { bodies, onClose, screen } = await renderForm();
  const total = screen.getByRole('textbox', { name: 'Total' });
  const selectResource = async (name: string) => {
    await screen.getByRole('combobox', { name: 'Resource' }).click();
    await screen.getByRole('option', { name }).click();
  };

  await selectResource('Water (l)');
  await screen.getByRole('textbox', { name: 'Bathroom' }).fill('3500');
  await screen.getByRole('textbox', { name: 'Kitchen' }).fill('1200,5');
  await expect.element(total).toHaveValue('4700.5');
  await expect.element(screen.getByText(/^Rooms use 4,700\.5 of 4,700\.5 l\./)).toBeVisible();

  // The amounts belong to the rooms of the previous resource.
  await selectResource('Electricity (kWh)');
  await expect.element(total).not.toBeInTheDocument();
  await expect.element(screen.getByRole('textbox', { name: 'Limit' })).toHaveValue('');
  await selectResource('Water (l)');

  await total.fill('5000');
  await screen.getByRole('textbox', { name: 'Bathroom' }).fill('3500');
  await expect.element(total).toHaveValue('5000');
  await screen.getByRole('textbox', { name: 'Name' }).fill('Water budget');
  await screen.getByRole('button', { name: 'Create limit' }).click();

  await expect.poll(() => onClose.mock.calls.length).toBe(1);
  expect(bodies).toEqual([
    expect.objectContaining({ limit: 5000, resourceId: 'water', rooms: [{ limit: 3500, room: 'Bathroom' }] }),
  ]);
});

test('keeps the saved total when a room is emptied, and a room without meters', async () => {
  const limit = {
    active: true,
    id: 'limit',
    limit: 4700,
    name: 'Water budget',
    period: 'Month',
    resource: water,
    rooms: [
      { limit: 3500, room: 'Bathroom' },
      { limit: 1200, room: 'Spa' },
    ],
  } as Limit;
  const { bodies, onClose, screen } = await renderForm(limit);

  await expect.element(screen.getByRole('textbox', { name: 'Kitchen' })).toHaveValue('');
  await screen.getByRole('textbox', { name: 'Bathroom' }).fill('0');
  await screen.getByRole('button', { name: 'Update limit' }).click();
  await expect.element(screen.getByText('Limit must be greater than zero')).toBeVisible();
  await screen.getByRole('textbox', { name: 'Bathroom' }).fill('');
  await expect.element(screen.getByRole('textbox', { name: 'Bathroom' })).toHaveValue('');
  await expect.element(screen.getByRole('textbox', { name: 'Total' })).toHaveValue('4700');
  await screen.getByRole('button', { name: 'Update limit' }).click();

  await expect.poll(() => onClose.mock.calls.length).toBe(1);
  expect(bodies).toEqual([expect.objectContaining({ limit: 4700, rooms: [{ limit: 1200, room: 'Spa' }] })]);
});

async function renderForm(limit?: Limit) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity }, mutations: { retry: false } } });
  client.setQueryData(
    queryKeys.resources.list('space'),
    listPage([water, { id: 'power', name: 'Electricity', unit: 'kWh' }]),
  );
  client.setQueryData(queryKeys.meters.all('space'), meters);
  client.setQueryData(queryKeys.users.me, {
    user: { spaces: [{ id: 'space', role: { permissions: [SpacePermissions.limits.plan] } }] },
  });
  const bodies: unknown[] = [];
  const save = async ({ request }: { request: Request }) => {
    bodies.push(await request.json());
    return HttpResponse.json({});
  };
  worker.use(
    http.post('http://localhost:5000/api/spaces/space/limits', save),
    http.put('http://localhost:5000/api/spaces/space/limits/limit', save),
  );
  const onClose = vi.fn<() => void>();
  const screen = await render(
    <QueryClientProvider client={client}>
      {limit ? <LimitUpdateForm limit={limit} onClose={onClose} /> : <LimitCreateForm onClose={onClose} />}
    </QueryClientProvider>,
  );
  return { bodies, onClose, screen };
}
