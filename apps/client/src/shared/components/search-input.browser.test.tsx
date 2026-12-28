import '@kijk/ui/globals.css';
import { expect, onTestFinished, test, vi } from 'vite-plus/test';
import { page, userEvent } from 'vite-plus/test/browser';
import { render } from 'vitest-browser-react';

import { maxSearchLength } from '@/shared/lib/list-search';

import { SearchInput } from './search-input';

test('applies the trimmed search once typing pauses', async () => {
  const onSearch = vi.fn<(search: string) => void>();
  const screen = await render(<SearchInput aria-label='Search accounts' onSearch={onSearch} />);

  await screen.getByRole('searchbox', { name: 'Search accounts' }).fill('  check ');

  expect(onSearch).not.toHaveBeenCalled();
  await expect.poll(() => onSearch.mock.calls).toEqual([['check']]);
});

test('applies the search immediately on Enter without a second debounced search', async () => {
  const onSearch = vi.fn<(search: string) => void>();
  const screen = await render(<SearchInput aria-label='Search accounts' onSearch={onSearch} />);

  await screen.getByRole('searchbox', { name: 'Search accounts' }).fill('check');
  await userEvent.keyboard('{Enter}');

  expect(onSearch.mock.calls).toEqual([['check']]);
  await new Promise((resolve) => setTimeout(resolve, 700));
  expect(onSearch.mock.calls).toEqual([['check']]);
});

test('applies the search immediately with the search button', async () => {
  const onSearch = vi.fn<(search: string) => void>();
  const screen = await render(<SearchInput aria-label='Search accounts' onSearch={onSearch} />);

  await screen.getByRole('searchbox', { name: 'Search accounts' }).fill('check');
  await screen.getByRole('button', { name: 'Search' }).click();

  expect(onSearch.mock.calls).toEqual([['check']]);
});

test('does not apply the same search twice', async () => {
  const onSearch = vi.fn<(search: string) => void>();
  const screen = await render(<SearchInput aria-label='Search accounts' onSearch={onSearch} />);

  await screen.getByRole('searchbox', { name: 'Search accounts' }).fill('check');
  await expect.poll(() => onSearch.mock.calls).toEqual([['check']]);
  await userEvent.keyboard('{Enter}');
  await screen.getByRole('button', { name: 'Search' }).click();

  expect(onSearch.mock.calls).toEqual([['check']]);
});

test('shows an applied search that changes from outside', async () => {
  const screen = await render(<SearchInput aria-label='Search accounts' value='check' onSearch={() => {}} />);
  await expect.element(screen.getByRole('searchbox', { name: 'Search accounts' })).toHaveValue('check');

  await screen.rerender(<SearchInput aria-label='Search accounts' value='' onSearch={() => {}} />);

  await expect.element(screen.getByRole('searchbox', { name: 'Search accounts' })).toHaveValue('');
  expect(screen.getByRole('searchbox', { name: 'Search accounts' }).element()).toHaveProperty('value', '');
});

test('keeps the draft while URL navigation is pending and preserves newer typing on acknowledgement', async () => {
  const onSearch = vi.fn<(search: string) => void>();
  const screen = await render(<SearchInput aria-label='Search accounts' value='old' onSearch={onSearch} />);
  const input = screen.getByRole('searchbox', { name: 'Search accounts' });
  await input.fill('new');
  await userEvent.keyboard('{Enter}');
  await expect.element(input).toHaveValue('new');
  await input.fill('newer');
  await screen.rerender(<SearchInput aria-label='Search accounts' value='new' onSearch={onSearch} />);
  await expect.element(input).toHaveValue('newer');
  expect(input.element()).toHaveProperty('value', 'newer');
  await expect.poll(() => onSearch.mock.calls).toEqual([['new'], ['newer']]);
});

test('abandons a pending draft when the URL changes externally', async () => {
  const onSearch = vi.fn<(search: string) => void>();
  const screen = await render(<SearchInput aria-label='Search accounts' value='old' onSearch={onSearch} />);
  await screen.getByRole('searchbox', { name: 'Search accounts' }).fill('abandoned');
  await screen.rerender(<SearchInput aria-label='Search accounts' value='restored' onSearch={onSearch} />);
  await expect.element(screen.getByRole('searchbox', { name: 'Search accounts' })).toHaveValue('restored');
  await new Promise((resolve) => setTimeout(resolve, 700));
  expect(onSearch).not.toHaveBeenCalled();
});

test('cancels pending searches when the field unmounts', async () => {
  const onSearch = vi.fn<(search: string) => void>();
  const screen = await render(<SearchInput aria-label='Search accounts' onSearch={onSearch} />);
  await screen.getByRole('searchbox', { name: 'Search accounts' }).fill('abandoned');
  await screen.unmount();
  await new Promise((resolve) => setTimeout(resolve, 700));
  expect(onSearch).not.toHaveBeenCalled();
});

test('accepts no more text than the URL keeps', async () => {
  const onSearch = vi.fn<(search: string) => void>();
  const screen = await render(<SearchInput aria-label='Search accounts' onSearch={onSearch} />);

  await screen.getByRole('searchbox', { name: 'Search accounts' }).fill('x'.repeat(maxSearchLength + 1));
  await userEvent.keyboard('{Enter}');

  expect(onSearch.mock.calls).toEqual([['x'.repeat(maxSearchLength)]]);
});

test('opens a collapsible field with a button on phones and clears the search on closing', async () => {
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  await page.viewport(390, 844);
  onTestFinished(() => page.viewport(viewport.width, viewport.height));
  const onSearch = vi.fn<(search: string) => void>();
  const screen = await render(<SearchInput aria-label='Search accounts' collapsible onSearch={onSearch} />);
  const input = screen.getByRole('searchbox', { name: 'Search accounts' });
  await expect.element(input).not.toBeInTheDocument();

  await screen.getByRole('button', { name: 'Open search' }).click();
  await expect.element(input).toHaveFocus();
  await input.fill('check');
  await userEvent.keyboard('{Enter}');
  await screen.getByRole('button', { name: 'Close search' }).click();

  expect(onSearch.mock.calls).toEqual([['check'], ['']]);
  await expect.element(input).not.toBeInTheDocument();
  await screen.unmount();
});

test('shows a collapsible field right away while it filters', async () => {
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  await page.viewport(390, 844);
  onTestFinished(() => page.viewport(viewport.width, viewport.height));
  const screen = await render(
    <SearchInput aria-label='Search accounts' collapsible value='check' onSearch={() => {}} />,
  );

  await expect.element(screen.getByRole('searchbox', { name: 'Search accounts' })).toHaveValue('check');
  await screen.unmount();
});

test('keeps an active search visible when the screen gets narrow', async () => {
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  await page.viewport(1024, 768);
  onTestFinished(() => page.viewport(viewport.width, viewport.height));
  const screen = await render(<SearchInput aria-label='Search accounts' collapsible onSearch={() => {}} />);
  const input = screen.getByRole('searchbox', { name: 'Search accounts' });
  await input.fill('check');

  await page.viewport(390, 844);

  await expect.element(screen.getByRole('button', { name: 'Close search' })).toBeVisible();
  await expect.element(input).toHaveValue('check');
  await input.fill('');
  await expect.element(input).toBeVisible();
  await screen.unmount();
});
