import { queryKeys } from '@kijk/api/query-keys';
import type { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, test } from 'vite-plus/test';
import { userEvent } from 'vite-plus/test/browser';

import { Route as appRoute } from '@/routes/_authenticated/_app/route';
import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { renderRoute } from '@/test/render-route';

test('categories restores search, sort and page through URL, history and reload', async () => {
  const path = 'finances/categories';
  const endpoint = 'categories';
  const searchLabel = 'Search categories';
  const requests: URLSearchParams[] = [];
  worker.use(
    http.get(`http://localhost:5000/api/spaces/space/${endpoint}`, ({ request }) => {
      const query = new URL(request.url).searchParams;
      requests.push(query);
      return HttpResponse.json({ items: [], page: Number(query.get('page') ?? 1), pageSize: 10, totalCount: 35 });
    }),
    http.get('http://localhost:5000/api/spaces/space/category-rules', () =>
      HttpResponse.json({ items: [], page: 1, totalCount: 0 }),
    ),
  );
  const { router, screen, cleanup } = await renderRoute({
    initialEntry: `/space/${path}?page=2&search=fuel&sort=Kind`,
    overviewRoute: appRoute,
    seedQueryClient,
  });
  await expect.element(screen.getByRole('searchbox', { name: searchLabel })).toHaveValue('fuel');
  expect(requests.at(-1)?.get('page')).toBe('2');
  expect(requests.at(-1)?.get('sort')).toBe('Kind');
  await screen.getByRole('button', { name: 'Next', exact: true }).click();
  await expect.poll(() => router.state.location.search.page).toBe(3);
  router.history.back();
  await expect.poll(() => router.state.location.search.page).toBe(2);
  router.history.forward();
  await expect.poll(() => router.state.location.search.page).toBe(3);
  await screen.getByRole('button', { name: 'Display' }).click();
  await screen.getByRole('combobox', { name: 'Sort by' }).click();
  await screen.getByRole('option', { name: 'Name' }).click();
  await expect.poll(() => router.state.location.search).toEqual({ search: 'fuel' });
  await userEvent.keyboard('{Escape}');
  await screen.getByRole('searchbox', { name: searchLabel }).fill('water');
  await screen.getByRole('button', { name: 'Search', exact: true }).click();
  await expect.poll(() => router.state.location.search.search).toBe('water');
  const url = router.state.location.href;
  await cleanup();
  const reloaded = await renderRoute({ initialEntry: url, overviewRoute: appRoute, seedQueryClient });
  await expect.element(reloaded.screen.getByRole('searchbox', { name: searchLabel })).toHaveValue('water');
  // Default page and sort stay out of the URL.
  expect(reloaded.router.state.location.search).toEqual({ search: 'water' });
});

test('rules restore their table state and switching tabs starts the other table fresh', async () => {
  const requests: URL[] = [];
  worker.use(
    ...['categories', 'category-rules'].map((feature) =>
      http.get(`http://localhost:5000/api/spaces/space/${feature}`, ({ request }) => {
        const url = new URL(request.url);
        requests.push(url);
        return HttpResponse.json({
          items: [],
          page: Number(url.searchParams.get('page') ?? 1),
          pageSize: 10,
          totalCount: 35,
        });
      }),
    ),
  );
  const { router, screen, cleanup } = await renderRoute({
    initialEntry: '/space/finances/categories?tab=rules&search=merchant&page=3&sort=Category',
    overviewRoute: appRoute,
    seedQueryClient,
  });
  const rulesSearch = screen.getByRole('searchbox', { name: 'Search rules' });
  await expect.element(rulesSearch).toHaveValue('merchant');
  await expect
    .poll(() => requests.findLast((url) => url.pathname.endsWith('/category-rules'))?.searchParams.get('sort'))
    .toBe('Category');

  await screen.getByRole('tab', { name: 'Categories', exact: true }).click();
  await expect.element(screen.getByRole('searchbox', { name: 'Search categories' })).toHaveValue('');
  // The default tab, page and search stay out of the URL.
  await expect.poll(() => router.state.location.search).toEqual({});

  router.history.back();
  await expect.element(rulesSearch).toHaveValue('merchant');
  const url = router.state.location.href;
  await cleanup();
  const reloaded = await renderRoute({ initialEntry: url, overviewRoute: appRoute, seedQueryClient });
  await expect.element(reloaded.screen.getByRole('searchbox', { name: 'Search rules' })).toHaveValue('merchant');
  expect(reloaded.router.state.location.search).toEqual({
    tab: 'rules',
    search: 'merchant',
    page: 3,
    sort: 'Category',
  });
});

test('marks default categories, which cannot be changed', async () => {
  const category = { color: '#123456', icon: 'zap', kind: 'Expense' };
  worker.use(
    http.get('http://localhost:5000/api/spaces/space/categories', () =>
      HttpResponse.json(
        listPage([
          { ...category, creatorType: 'System', id: 'groceries', name: 'Groceries' },
          { ...category, creatorType: 'User', id: 'garden', name: 'Garden' },
        ]),
      ),
    ),
  );
  const { screen } = await renderRoute({
    initialEntry: '/space/finances/categories',
    overviewRoute: appRoute,
    seedQueryClient,
  });

  await expect.element(screen.getByRole('row', { name: /Groceries/ })).toMatchTextContent(/Expense · Default/);
  await expect.element(screen.getByRole('row', { name: /Garden/ })).not.toMatchTextContent(/Default/);
});

function seedQueryClient(client: QueryClient) {
  client.setQueryData(queryKeys.users.me, {
    status: 'Ready',
    user: { id: 'user', spaces: [{ id: 'space', isPersonal: true, role: { permissions: [] } }] },
  });
  client.setQueryData(queryKeys.resources.list('space'), listPage([]));
}
