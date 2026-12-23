vi.mock('@/shared/hooks/use-active-space', () => ({ useSpaceId: () => 'space' }));
import type { Meter } from '@kijk/api/meters/types';
import { Dialog } from '@kijk/ui/components/dialog';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, test, vi } from 'vite-plus/test';
import { render } from 'vitest-browser-react';

import type { Resource } from '@/shared/types/domain';
import { worker } from '@/test/mocks/browser';

import { ResourceMetersContent } from './meters-content';

const url = 'http://localhost:5000/api/spaces/space/meters';
const water = { id: 'water', name: 'Water' } as Resource;

test('adds, renames and archives the meters of one resource', async () => {
  let meters: Meter[] = [
    { id: 'first', resourceId: 'water', name: null, room: null, isArchived: false },
    { id: 'other', resourceId: 'gas', name: 'Boiler', room: null, isArchived: false },
  ];
  worker.use(
    http.get(url, () => HttpResponse.json(meters)),
    http.post(url, async ({ request }) => {
      const meter = { ...((await request.json()) as Meter), id: 'second', isArchived: false };
      meters = [...meters, meter];
      return HttpResponse.json(meter);
    }),
    http.put(`${url}/:id`, async ({ params, request }) => {
      const change = (await request.json()) as Partial<Meter>;
      meters = meters.map((meter) => (meter.id === params.id ? { ...meter, ...change } : meter));
      return HttpResponse.json(meters.find((meter) => meter.id === params.id));
    }),
  );
  const screen = await render(
    <QueryClientProvider client={new QueryClient()}>
      <Dialog open>
        <ResourceMetersContent resource={water} />
      </Dialog>
    </QueryClientProvider>,
  );

  await expect.element(screen.getByText('Unnamed meter')).toBeVisible();
  await expect.element(screen.getByText('Boiler')).not.toBeInTheDocument();

  await screen.getByRole('button', { name: 'Add meter' }).click();
  await expect.element(screen.getByText('Name is required')).toBeVisible();
  await screen.getByRole('textbox', { name: 'Name' }).fill('Cold');
  await screen.getByRole('textbox', { name: 'Room (optional)' }).fill('Bathroom');
  await screen.getByRole('button', { name: 'Add meter' }).click();
  await expect.element(screen.getByText('Bathroom · Cold')).toBeVisible();
  await expect.element(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('');

  await screen.getByRole('button', { name: 'Edit Unnamed meter' }).click();
  await screen.getByRole('textbox', { name: 'Name' }).first().fill('Warm');
  await screen.getByRole('button', { name: 'Save' }).click();
  await expect.element(screen.getByText('Warm', { exact: true })).toBeVisible();

  await screen.getByRole('button', { name: 'Archive Bathroom · Cold' }).click();
  await expect.element(screen.getByText('Archived')).toBeVisible();
  await screen.getByRole('button', { name: 'Restore Bathroom · Cold' }).click();
  await expect.element(screen.getByText('Archived')).not.toBeInTheDocument();
});
