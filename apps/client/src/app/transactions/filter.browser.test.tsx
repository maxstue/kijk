import { queryKeys } from '@kijk/api/query-keys';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, test, vi } from 'vite-plus/test';
import { userEvent } from 'vite-plus/test/browser';

import { listPage } from '@/test/list-page';
import { openFilter } from '@/test/open-filter';
import { render } from '@/test/render-space';

import { TransactionFilter } from './filter';

const categories = [
  {
    color: '#16a34a',
    creatorType: 'System',
    icon: 'shopping-basket',
    id: 'groceries',
    kind: 'Expense',
    name: 'Groceries',
  },
  { color: '#2563eb', creatorType: 'System', icon: 'house', id: 'housing', kind: 'Expense', name: 'Housing' },
];

function renderFilter(value: string[], onChange: (categoryIds: string[]) => void, items = categories) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(queryKeys.categories.list('space'), listPage(items));
  return render(
    <QueryClientProvider client={client}>
      <TransactionFilter categoryIds={value} onCategoryIdsChange={onChange} />
    </QueryClientProvider>,
  );
}

test('adds a category to the selection', async () => {
  const onChange = vi.fn<(categoryIds: string[]) => void>();
  const screen = await renderFilter(['groceries'], onChange);

  await expect.element(screen.getByRole('button', { name: 'Change Category filter: Groceries' })).toBeVisible();
  await openFilter('Category');
  await expect.element(screen.getByRole('menuitemcheckbox', { name: 'Groceries' })).toBeChecked();
  await screen.getByRole('menuitemcheckbox', { name: 'Housing' }).click();

  expect(onChange).toHaveBeenCalledWith(['groceries', 'housing']);
  // The menu stays open to choose more categories.
  await expect.element(screen.getByRole('menuitemcheckbox', { name: 'Housing' })).toBeVisible();
  await screen.unmount();
});

test('removes one category or the whole selection', async () => {
  const onChange = vi.fn<(categoryIds: string[]) => void>();
  const screen = await renderFilter(['groceries', 'housing'], onChange);

  await screen.getByRole('button', { name: 'Remove Category filter' }).click();
  expect(onChange).toHaveBeenLastCalledWith([]);

  await screen.getByRole('button', { name: 'Change Category filter: 2 selected' }).click();
  await screen.getByRole('menuitemcheckbox', { name: 'Groceries' }).click();
  expect(onChange).toHaveBeenLastCalledWith(['housing']);
  await screen.unmount();
});

test('keeps the filter of a deleted category removable', async () => {
  const onChange = vi.fn<(categoryIds: string[]) => void>();
  const screen = await renderFilter(['deleted'], onChange);

  await expect.element(screen.getByRole('button', { name: 'Change Category filter: 1 selected' })).toBeVisible();
  await screen.getByRole('button', { name: 'Remove Category filter' }).click();

  expect(onChange).toHaveBeenCalledWith([]);
  await screen.unmount();
});

test('searches a long list of categories with the keyboard', async () => {
  const onChange = vi.fn<(categoryIds: string[]) => void>();
  const more = Array.from({ length: 8 }, (_, index) => ({
    ...categories[0],
    id: `other-${index}`,
    name: `Other ${index}`,
  }));
  const screen = await renderFilter(['groceries'], onChange, [...categories, ...more]);

  await openFilter('Category');
  await expect.element(screen.getByRole('combobox')).toHaveFocus();
  await expect.element(screen.getByRole('option', { name: 'Groceries' })).toHaveAttribute('aria-checked', 'true');
  await userEvent.keyboard('usin');
  await expect.poll(() => screen.getByRole('option').all().length).toBe(1);
  await userEvent.keyboard('{Enter}');

  expect(onChange).toHaveBeenCalledWith(['groceries', 'housing']);
  await expect.element(screen.getByRole('option', { name: 'Housing' })).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(screen.getByRole('combobox')).not.toBeInTheDocument();
  await screen.unmount();
});
