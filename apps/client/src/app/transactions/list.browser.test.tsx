import '@kijk/ui/globals.css';
import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import * as transactionsOptions from '@kijk/api/transactions/options';
import type { Transaction, TransactionPageQuery } from '@kijk/api/transactions/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { Toaster } from 'sonner';
import { expect, onTestFinished, test } from 'vite-plus/test';
import { page, userEvent } from 'vite-plus/test/browser';

import { formatStringToCurrency } from '@/shared/utils/format';
import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { render } from '@/test/render-space';

import { TransactionList } from './list';

const query: TransactionPageQuery = { month: 12, page: 1, pageSize: 50, year: 2026 };
const transaction: Transaction = {
  id: 'transaction',
  accountId: null,
  accountName: 'DKB Giro',
  amount: -1234.5,
  bookingDate: '2026-12-20',
  categoryId: 'groceries',
  categoryName: 'Groceries',
  categorySource: null,
  counterparty: 'A counterparty with a name that is much longer than a phone is wide',
  currency: 'EUR',
  isTransfer: false,
  purpose: 'Card payment',
  rememberKeywords: [],
  rememberScope: null,
  status: 'Pending',
};

async function renderList(width: number, permissions: string[] = [SpacePermissions.finances.record], totalCount = 1) {
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  await page.viewport(width, 844);
  onTestFinished(() => page.viewport(viewport.width, viewport.height));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(queryKeys.users.me, { user: { spaces: [{ id: 'space', role: { permissions } }] } });
  client.setQueryData(queryKeys.categories.list('space'), listPage([]));
  client.setQueryData(queryKeys.accounts.list('space'), listPage([]));
  client.setQueryData(transactionsOptions.listQueryOptions('space', query).queryKey, {
    ...listPage([transaction]),
    pageSize: query.pageSize,
    totalCount,
    incoming: 0,
    outgoing: -1234.5,
  });
  const screen = await render(
    <QueryClientProvider client={client}>
      <TransactionList query={query} selectable onPageChange={() => {}} onPageSizeChange={() => {}} />
      <Toaster />
    </QueryClientProvider>,
  );
  onTestFinished(() => screen.unmount());
  return screen;
}

test.each([320, 390])('shows the whole amount without scrolling at %i px', async (width) => {
  const screen = await renderList(width);

  const amounts = screen.getByText(formatStringToCurrency(-1234.5), { exact: true });
  await expect.element(amounts.first()).toBeVisible();
  for (const amount of amounts.elements()) {
    expect(amount.getBoundingClientRect().right).toBeLessThanOrEqual(width);
  }
  const container = document.querySelector('[data-slot="table-container"]');
  expect(container?.scrollWidth).toBe(container?.clientWidth);
  await expect.element(screen.getByRole('button', { name: 'Edit transaction' })).not.toBeInTheDocument();
  await expect.element(screen.getByText(/ · Pending$/)).toBeVisible();
});

test('opens a transaction with a tap anywhere on the row and deletes it from there', async () => {
  const deleted: unknown[] = [];
  worker.use(
    http.delete('http://localhost:5000/api/spaces/space/transactions/:id', ({ params }) => {
      deleted.push(params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const screen = await renderList(390);

  await screen.getByText('Groceries').click({ force: true });
  await expect.element(screen.getByRole('dialog', { name: 'Edit transaction' })).toBeVisible();
  await screen.getByRole('button', { name: 'Delete transaction' }).click();
  await screen.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();

  await expect.poll(() => deleted).toEqual(['transaction']);
});

test('does not delete a transaction while its changes are saved', async () => {
  const saving = Promise.withResolvers<void>();
  worker.use(
    http.put('http://localhost:5000/api/spaces/space/transactions/:id', async () => {
      await saving.promise;
      return HttpResponse.json(transaction);
    }),
    http.get('http://localhost:5000/api/spaces/space/*', () => HttpResponse.json(listPage([]))),
  );
  const screen = await renderList(390);
  await screen.getByText('Groceries').click({ force: true });
  const deleteButton = screen.getByRole('button', { name: 'Delete transaction' });
  await expect.element(deleteButton).toBeEnabled();

  await screen.getByRole('textbox', { name: 'Purpose' }).fill('Changed');
  await screen.getByRole('button', { name: 'Update transaction' }).click();

  await expect.element(deleteButton).toBeDisabled();
  saving.resolve();
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
});

test('cannot be closed while it deletes a transaction', async () => {
  const deleting = Promise.withResolvers<void>();
  worker.use(
    http.delete('http://localhost:5000/api/spaces/space/transactions/:id', async () => {
      await deleting.promise;
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('http://localhost:5000/api/spaces/space/*', () => HttpResponse.json(listPage([]))),
  );
  const screen = await renderList(390);
  await screen.getByText('Groceries').click({ force: true });
  await screen.getByRole('button', { name: 'Delete transaction' }).click();
  const confirmation = screen.getByRole('alertdialog');
  await confirmation.getByRole('button', { name: 'Delete', exact: true }).click();

  await expect.element(confirmation.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  deleting.resolve();
  await expect.element(confirmation).not.toBeInTheDocument();
  await expect.element(screen.getByText('Transaction deleted')).toBeVisible();
});

test('waits with deleting from the row until the changes of the closed dialog are saved', async () => {
  const saving = Promise.withResolvers<void>();
  worker.use(
    http.put('http://localhost:5000/api/spaces/space/transactions/:id', async () => {
      await saving.promise;
      return HttpResponse.json(transaction);
    }),
    http.get('http://localhost:5000/api/spaces/space/*', () => HttpResponse.json(listPage([transaction]))),
  );
  const screen = await renderList(1024);
  await screen.getByRole('button', { name: 'Edit transaction' }).click();
  await screen.getByRole('textbox', { name: 'Purpose' }).fill('Changed');
  await screen.getByRole('button', { name: 'Update transaction' }).click();
  await userEvent.keyboard('{Escape}');
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();

  await screen.getByRole('button', { name: 'Delete transaction' }).click();
  const buttons = screen.getByRole('alertdialog').getByRole('button');
  await expect.element(buttons.last()).toBeDisabled();
  saving.resolve();
  await expect.element(buttons.last()).toBeEnabled();
});

test('selects a transaction without opening it', async () => {
  const screen = await renderList(390);

  await screen.getByRole('checkbox', { name: 'Select transaction' }).click();

  await expect.element(screen.getByRole('toolbar', { name: 'Selected transactions' })).toBeVisible();
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
});

test('shows the details in the row without the permission to record', async () => {
  const screen = await renderList(390, []);

  await expect.element(screen.getByRole('button', { name: transaction.counterparty ?? '' })).not.toBeInTheDocument();
  await expect.element(screen.getByText('Card payment').first()).toBeVisible();
  await expect.element(screen.getByText('DKB Giro').first()).toBeVisible();
});

test('keeps the columns where there is room', async () => {
  const screen = await renderList(1024);

  await expect.element(screen.getByText('Category', { exact: true })).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Edit transaction' })).toBeVisible();
  await expect.element(screen.getByRole('combobox', { name: 'Category' })).toBeVisible();
});

test('offers paging only when there is a second page', async () => {
  const onePage = await renderList(1280);
  await expect.element(onePage.getByText('Page 1 of 1 · 1 transactions')).toBeVisible();
  await expect.element(onePage.getByRole('button', { name: 'Next', exact: true })).not.toBeInTheDocument();
  await onePage.unmount();

  const twoPages = await renderList(1280, [], 51);
  await expect.element(twoPages.getByRole('button', { name: 'Previous', exact: true })).toBeDisabled();
  await expect.element(twoPages.getByRole('button', { name: 'Next', exact: true })).toBeEnabled();
});
