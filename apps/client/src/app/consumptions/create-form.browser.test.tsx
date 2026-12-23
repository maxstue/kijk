vi.mock('@/shared/hooks/use-active-space', () => ({ useSpaceId: () => 'space' }));
vi.mock('@/shared/hooks/use-space-permission', () => ({ useSpacePermission: () => true }));
vi.mock('@tanstack/react-router', () => ({
  getRouteApi: () => ({ useSearch: () => ({ month: 'january', year: 2026 }) }),
}));
import type { Meter } from '@kijk/api/meters/types';
import { queryKeys } from '@kijk/api/query-keys';
import { TooltipProvider } from '@kijk/ui/components/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, test, vi } from 'vite-plus/test';
import { render } from 'vitest-browser-react';

import type { Consumption } from '@/shared/types/domain';
import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';

import { ConsumptionCreateForm } from './create-form';

const water = '11111111-1111-4111-8111-111111111111';
const gas = '11111111-1111-4111-8111-111111111112';
const warm: Meter = {
  id: '22222222-2222-4222-8222-222222222221',
  resourceId: water,
  name: 'Warm',
  room: 'Bathroom',
  isArchived: false,
};
const cold: Meter = { ...warm, id: '22222222-2222-4222-8222-222222222222', name: 'Cold' };
const old: Meter = { ...warm, id: '22222222-2222-4222-8222-222222222223', name: 'Old', isArchived: true };
const boiler: Meter = { ...warm, id: '22222222-2222-4222-8222-222222222224', resourceId: gas, name: null, room: null };

const reading = (meter: Meter, calculatedMeterReading: number) =>
  ({ id: meter.id, meter, date: '2026-01-01T00:00:00Z', calculatedMeterReading }) as unknown as Consumption;

test('asks for the meter only when the resource has several and uses its own previous reading', async () => {
  const bodies: unknown[] = [];
  const meters = [warm, cold, old, boiler];
  worker.use(
    // The first entry of a resource creates its meter, so recording loads the meters again.
    http.get('http://localhost:5000/api/spaces/space/meters', () => HttpResponse.json(meters)),
    http.post('http://localhost:5000/api/spaces/space/consumptions', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ id: 'new' });
    }),
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const unit = { unit: 'm³', color: '#123456', icon: 'droplet' };
  queryClient.setQueryData(
    queryKeys.resources.list('space'),
    listPage([
      { id: water, name: 'Water', ...unit },
      { id: gas, name: 'Gas', ...unit },
    ]),
  );
  queryClient.setQueryData(queryKeys.meters.all('space'), meters);
  const onClose = vi.fn<() => void>();
  const screen = await render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ConsumptionCreateForm
          consumptions={[reading(warm, 8000), reading(cold, 600), reading(boiler, 50)]}
          onClose={onClose}
        />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  const select = async (label: string | RegExp, option: string) => {
    await screen.getByRole('combobox', { name: label }).click();
    await screen.getByRole('option', { name: option }).click();
  };

  await screen.getByRole('textbox', { name: 'Name' }).fill('January');
  await select(/^Entry type/, 'Consumption since previous reading');
  await screen.getByRole('spinbutton').fill('5');
  await select('Resource', 'Gas (m³)');
  await expect.element(screen.getByRole('combobox', { name: 'Meter' })).not.toBeInTheDocument();
  await expect.element(screen.getByText('55', { exact: true })).toBeVisible();

  await select('Resource', 'Water (m³)');
  await screen.getByRole('button', { name: 'Add' }).click();
  await expect.element(screen.getByText('Select a meter').last()).toBeVisible();
  expect(bodies).toEqual([]);

  await screen.getByRole('combobox', { name: 'Meter' }).click();
  await expect.element(screen.getByRole('option', { name: 'Bathroom · Old' })).not.toBeInTheDocument();
  await screen.getByRole('option', { name: 'Bathroom · Cold' }).click();
  await expect.element(screen.getByText('605', { exact: true })).toBeVisible();
  await screen.getByRole('button', { name: 'Add' }).click();

  await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(bodies).toEqual([expect.objectContaining({ meterId: cold.id, resourceId: water, value: 5 })]);
});
