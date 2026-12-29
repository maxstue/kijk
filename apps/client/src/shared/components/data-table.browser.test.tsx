import type { ListQuery } from '@kijk/api/paging';
import { QueryClient, QueryClientProvider, keepPreviousData, queryOptions } from '@tanstack/react-query';
import { useState } from 'react';
import { expect, test, vi } from 'vite-plus/test';
import { render } from 'vitest-browser-react';

import type { TableSearch, TableSort } from '@/shared/lib/table-query';

import { DataTable } from './data-table';
import type { DataTableColumn } from './data-table';
import { TableControls } from './table-controls';

interface Item {
  id: string;
  name: string;
  amount: number;
}

type ItemSort = 'Name' | 'Amount';

const columns: Array<DataTableColumn<Item>> = [
  { cell: (item) => item.name, header: 'Name', id: 'name' },
  { cell: (item) => item.amount, header: 'Amount', id: 'amount' },
];

const sort: TableSort<ItemSort> = [
  { label: 'Name', value: 'Name' },
  { label: 'Amount', value: 'Amount' },
];

const items: Item[] = Array.from({ length: 12 }, (_, index) => ({
  id: String(index),
  amount: 12 - index,
  name: `Item ${String(index + 1).padStart(2, '0')}`,
}));

/** Answers like the API: searches, sorts, pages and clamps a page past the end to the last page. */
function fakeApi(query: ListQuery<ItemSort>) {
  const pageSize = query.pageSize ?? items.length;
  const matching = items
    .filter((item) => !query.search || item.name.toLowerCase().includes(query.search.toLowerCase()))
    .toSorted((left, right) =>
      query.sort === 'Amount' ? left.amount - right.amount : left.name.localeCompare(right.name),
    );
  const lastPage = Math.max(1, Math.ceil(matching.length / pageSize));
  const page = Math.min(query.page ?? 1, lastPage);
  const start = (page - 1) * pageSize;
  return Promise.resolve({
    items: matching.slice(start, start + pageSize),
    page,
    pageSize,
    totalCount: matching.length,
  });
}

function renderTable(api = vi.fn<typeof fakeApi>(fakeApi)) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const screen = render(
    <QueryClientProvider client={client}>
      <TestTable api={api} />
    </QueryClientProvider>,
  );
  return { api, client, screen };
}

interface Props {
  api: typeof fakeApi;
}
function TestTable({ api }: Props) {
  const [search, setSearch] = useState<Partial<TableSearch>>({});
  const controlProps = {
    onSearchChange: (change: Partial<TableSearch>) => setSearch((previous) => ({ ...previous, ...change })),
    search,
    sort,
  };
  return (
    <>
      <TableControls {...controlProps} searchLabel='Search items' searchPlaceholder='Search name...' />
      <DataTable
        {...controlProps}
        columns={columns}
        emptyState={<p>No items</p>}
        label='Items'
        queryOptions={(query) =>
          queryOptions({
            placeholderData: keepPreviousData,
            queryFn: () => api(query),
            queryKey: ['items', query],
          })
        }
      />
    </>
  );
}

function renderedNames(container: HTMLElement) {
  return [...container.querySelectorAll('tbody tr')].map((row) => row.querySelector('td')?.textContent);
}

test('requests the first page with the default sort and pages on the server', async () => {
  const { api, screen } = renderTable();
  const rendered = await screen;

  await expect.poll(() => renderedNames(rendered.container)).toHaveLength(10);
  expect(renderedNames(rendered.container)[0]).toBe('Item 01');
  expect(api).toHaveBeenCalledWith({ page: 1, pageSize: 10, search: undefined, sort: 'Name' });

  await rendered.getByRole('button', { name: 'Next' }).click();

  await expect.poll(() => renderedNames(rendered.container)).toEqual(['Item 11', 'Item 12']);
  expect(api).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
});

test('sorts on the server from the display menu and starts at the first page again', async () => {
  const { api, screen } = renderTable();
  const rendered = await screen;
  await rendered.getByRole('button', { name: 'Next' }).click();
  await expect.poll(() => renderedNames(rendered.container)).toEqual(['Item 11', 'Item 12']);

  await rendered.getByRole('button', { name: 'Display' }).click();
  await rendered.getByRole('combobox', { name: 'Sort by' }).click();
  await rendered.getByRole('option', { name: 'Amount' }).click();

  await expect.poll(() => renderedNames(rendered.container)[0]).toBe('Item 12');
  expect(api).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, sort: 'Amount' }));
});

test('searches on the server together with sort and page, starting at the first page', async () => {
  const { api, screen } = renderTable();
  const rendered = await screen;
  await rendered.getByRole('button', { name: 'Next' }).click();
  await expect.poll(() => renderedNames(rendered.container)).toEqual(['Item 11', 'Item 12']);

  await rendered.getByRole('searchbox', { name: 'Search items' }).fill('item 1');
  await rendered.getByRole('button', { name: 'Search' }).click();

  await expect.poll(() => renderedNames(rendered.container)).toEqual(['Item 10', 'Item 11', 'Item 12']);
  expect(api).toHaveBeenLastCalledWith({ page: 1, pageSize: 10, search: 'item 1', sort: 'Name' });
});

test('follows the API to the last page when the requested one no longer exists', async () => {
  let shrunk = false;
  const api = vi.fn<typeof fakeApi>((query) =>
    fakeApi(shrunk ? { ...query, search: query.search ?? 'item 0' } : query),
  );
  const { client, screen } = renderTable(api);
  const rendered = await screen;
  await rendered.getByRole('button', { name: 'Next' }).click();
  await expect.poll(() => renderedNames(rendered.container)).toEqual(['Item 11', 'Item 12']);

  // The rows of page 2 are deleted; the refetch answers with the new last page.
  shrunk = true;
  await client.invalidateQueries();

  // The table pages from the served page, without rewriting the requested one.
  await expect.poll(() => renderedNames(rendered.container)).toHaveLength(9);
  await expect.element(rendered.getByText('Rows 1–9 of 9')).toBeVisible();
  // One page needs no buttons.
  await expect.element(rendered.getByRole('button', { name: 'Previous' })).not.toBeInTheDocument();
  await expect.element(rendered.getByRole('button', { name: 'Next' })).not.toBeInTheDocument();
});

test('offers a retry when the page cannot be loaded', async () => {
  const api = vi.fn<typeof fakeApi>().mockRejectedValue(new Error('offline'));
  const { screen } = renderTable(api);
  const rendered = await screen;

  await expect.element(rendered.getByRole('alert')).toMatchTextContent(/The rows could not be loaded\./);
  api.mockImplementation(fakeApi);
  await rendered.getByRole('button', { name: 'Try again' }).click();

  await expect.poll(() => renderedNames(rendered.container)).toHaveLength(10);
  expect(renderedNames(rendered.container)).toHaveLength(10);
});

test('shows a refresh failure and retry alongside cached rows', async () => {
  const { api, client, screen } = renderTable();
  const rendered = await screen;
  await expect.poll(() => renderedNames(rendered.container)).toHaveLength(10);
  api.mockRejectedValueOnce(new Error('offline'));
  await client.invalidateQueries();
  await expect.element(rendered.getByRole('alert')).toBeVisible();
  await expect.element(rendered.getByRole('alert')).toMatchTextContent(/The rows could not be loaded\./);
  expect(renderedNames(rendered.container)).toHaveLength(10);
  await rendered.getByRole('button', { name: 'Try again' }).click();
  await expect.element(rendered.getByRole('alert')).not.toBeInTheDocument();
  expect(renderedNames(rendered.container)).toHaveLength(10);
});

test('shows one empty state and announces it when nothing matches', async () => {
  const { screen } = renderTable();
  const rendered = await screen;
  await expect.poll(() => renderedNames(rendered.container)).toHaveLength(10);

  await rendered.getByRole('searchbox', { name: 'Search items' }).fill('missing');
  await rendered.getByRole('button', { name: 'Search' }).click();

  await expect.element(rendered.getByText('No items')).toBeVisible();
  expect(rendered.getByRole('table').query()).toBeNull();
  await expect.element(rendered.getByRole('navigation', { name: 'List pages' })).toHaveTextContent('No results');
});

test('does not call the list empty while the rows load after a search without matches', async () => {
  const { api, screen } = renderTable();
  const rendered = await screen;
  await expect.poll(() => renderedNames(rendered.container)).toHaveLength(10);
  await rendered.getByRole('searchbox', { name: 'Search items' }).fill('missing');
  await expect.element(rendered.getByText('No items')).toBeVisible();

  const { promise, resolve } = Promise.withResolvers<void>();
  api.mockImplementation(async (query) => {
    await promise;
    return fakeApi(query);
  });
  await rendered.getByRole('searchbox', { name: 'Search items' }).fill('item 1');
  await expect.element(rendered.getByText('Loading…')).toBeVisible();
  await expect.element(rendered.getByText('No items')).not.toBeInTheDocument();
  resolve();
  await expect.poll(() => renderedNames(rendered.container)).toEqual(['Item 10', 'Item 11', 'Item 12']);
});
