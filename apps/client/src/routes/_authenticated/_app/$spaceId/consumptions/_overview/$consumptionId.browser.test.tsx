import { queryKeys } from '@kijk/api/query-keys';
import { expect, test, vi } from 'vite-plus/test';

import { Route as consumptionsRoute } from '@/routes/_authenticated/_app/$spaceId/consumptions/_overview/route';
import { listPage } from '@/test/list-page';
import { renderRoute } from '@/test/render-route';

test('loads the canonical consumption URL and closes to the overview while preserving search', async () => {
  const resource = {
    color: '#123456',
    creatorType: 'User',
    id: 'resource-7',
    name: 'Electricity',
    unit: 'kWh',
  };
  const { router, screen } = await renderRoute({
    initialEntry: '/space/consumptions/consumption-42?view=month&year=2026&month=september',
    overviewRoute: consumptionsRoute,
    seedQueryClient(queryClient) {
      queryClient.setQueryData(queryKeys.consumptions.detail('space', 'consumption-42'), {
        date: '2026-09-08',
        id: 'consumption-42',
        meter: { id: 'meter-1', name: null, room: null },
        name: 'Office electricity',
        resource,
        value: 42,
      });
      queryClient.setQueryData(queryKeys.resources.list('space'), listPage([resource]));
      queryClient.setQueryData(queryKeys.meters.all('space'), []);
      queryClient.setQueryData(queryKeys.costs.all('space'), []);
      queryClient.setQueryData(queryKeys.limits.list('space'), listPage([]));
      queryClient.setQueryData(queryKeys.consumptions.by('space', '2026'), []);
    },
  });

  await expect.element(screen.getByRole('heading', { name: 'Update Consumption' })).toBeVisible();
  await expect.element(screen.getByRole('spinbutton')).toHaveValue(42);
  await screen.getByRole('button', { name: 'Close' }).click();

  await vi.waitFor(() => expect(router.state.location.pathname).toBe('/space/consumptions'));
  expect(router.state.location.search).toEqual({ month: 'september', view: 'month', year: 2026 });
});
