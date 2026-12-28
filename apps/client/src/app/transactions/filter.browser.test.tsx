import { queryKeys } from '@kijk/api/query-keys';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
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

type OnChange = ComponentProps<typeof TransactionFilter>['onChange'];

function renderFilter(value: string[], onChange: OnChange, items = categories, uncategorized = false) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(queryKeys.categories.list('space'), listPage(items));
  return render(
    <QueryClientProvider client={client}>
      <TransactionFilter categoryIds={value} uncategorized={uncategorized} onChange={onChange} />
    </QueryClientProvider>,
  );
}

test('adds a category to the selection', async () => {
  const onChange = vi.fn<OnChange>();
  const screen = await renderFilter(['groceries'], onChange);

  await expect.element(screen.getByRole('button', { name: 'Change Category filter: Groceries' })).toBeVisible();
  await openFilter('Category');
  await expect.element(screen.getByRole('menuitemcheckbox', { name: 'Groceries' })).toBeChecked();
  await screen.getByRole('menuitemcheckbox', { name: 'Housing' }).click();

  expect(onChange).toHaveBeenCalledWith({ categoryIds: ['groceries', 'housing'], uncategorized: undefined });
  // The menu stays open to choose more categories.
  await expect.element(screen.getByRole('menuitemcheckbox', { name: 'Housing' })).toBeVisible();
  await screen.unmount();
});

test('removes one category or the whole selection', async () => {
  const onChange = vi.fn<OnChange>();
  const screen = await renderFilter(['groceries', 'housing'], onChange);

  await screen.getByRole('button', { name: 'Remove Category filter' }).click();
  expect(onChange).toHaveBeenLastCalledWith({ categoryIds: undefined, uncategorized: undefined });

  await screen.getByRole('button', { name: 'Change Category filter: 2 selected' }).click();
  await screen.getByRole('menuitemcheckbox', { name: 'Groceries' }).click();
  expect(onChange).toHaveBeenLastCalledWith({ categoryIds: ['housing'], uncategorized: undefined });
  await screen.unmount();
});

test('shows either uncategorized transactions or those of categories', async () => {
  const onChange = vi.fn<OnChange>();
  const screen = await renderFilter(['groceries'], onChange);

  await openFilter('Category');
  await screen.getByRole('menuitemcheckbox', { name: 'Uncategorized' }).click();
  expect(onChange).toHaveBeenLastCalledWith({ categoryIds: undefined, uncategorized: true });
  await screen.unmount();

  const uncategorized = await renderFilter([], onChange, categories, true);
  await uncategorized.getByRole('button', { name: 'Change Category filter: Uncategorized' }).click();
  await uncategorized.getByRole('menuitemcheckbox', { name: 'Housing' }).click();
  expect(onChange).toHaveBeenLastCalledWith({ categoryIds: ['housing'], uncategorized: undefined });
  await uncategorized.unmount();
});

test('keeps the filter of a deleted category removable', async () => {
  const onChange = vi.fn<OnChange>();
  const screen = await renderFilter(['deleted'], onChange);

  await expect.element(screen.getByRole('button', { name: 'Change Category filter: 1 selected' })).toBeVisible();
  await screen.getByRole('button', { name: 'Remove Category filter' }).click();

  expect(onChange).toHaveBeenCalledWith({ categoryIds: undefined, uncategorized: undefined });
  await screen.unmount();
});

test('searches a long list of categories with the keyboard', async () => {
  const onChange = vi.fn<OnChange>();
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

  expect(onChange).toHaveBeenCalledWith({ categoryIds: ['groceries', 'housing'], uncategorized: undefined });
  await expect.element(screen.getByRole('option', { name: 'Housing' })).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(screen.getByRole('combobox')).not.toBeInTheDocument();
  await screen.unmount();
});
