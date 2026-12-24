import { queryKeys } from '@kijk/api/query-keys';
import { expect, test } from 'vite-plus/test';

import { Route as appRoute } from '@/routes/_authenticated/_app/route';
import { listPage } from '@/test/list-page';
import { renderRoute } from '@/test/render-route';

test('steps through the years and lists the ones with entries', async () => {
  const { router, screen } = await renderRoute({
    initialEntry: '/space/consumptions?view=year&year=2024&month=june',
    overviewRoute: appRoute,
    seedQueryClient(client) {
      client.setQueryData(queryKeys.consumptions.years('space'), { years: [2021, 2022] });
      client.setQueryData(queryKeys.costs.all('space'), []);
      client.setQueryData(queryKeys.limits.list('space'), listPage([]));
      for (const year of ['2020', '2021', '2022', '2023', '2024']) {
        client.setQueryData(queryKeys.consumptions.by('space', year), []);
      }
    },
  });

  await screen.getByRole('button', { name: 'Previous year' }).click();
  await expect.poll(() => router.state.location.search.year).toBe(2023);
  await screen.getByRole('button', { name: '2023' }).click();
  await screen.getByRole('menuitemradio', { name: '2021' }).click();

  await expect.poll(() => router.state.location.search).toMatchObject({ month: 'june', view: 'year', year: 2021 });
  await expect.element(screen.getByRole('menu')).not.toBeInTheDocument();
});
