import { queryKeys } from '@kijk/api/query-keys';
import type { Transaction } from '@kijk/api/transactions/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { expect, test, vi } from 'vite-plus/test';

import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { render } from '@/test/render-space';

import { TransactionCreateForm } from './create-form';
import { TransactionUpdateForm } from './update-form';

const onClose = vi.fn<() => void>();

test('records an expense as a negative amount', async () => {
  const { requests, screen } = await renderForm(<TransactionCreateForm onClose={onClose} />);
  await expect.element(screen.getByRole('button', { name: 'Delete transaction' })).not.toBeInTheDocument();
  await screen.getByRole('textbox', { name: 'Amount (EUR)' }).fill('12.5');
  await screen.getByRole('button', { name: 'Record transaction' }).click();

  await expect
    .poll(() => requests)
    .toEqual([['POST transactions', expect.objectContaining({ amount: -12.5, status: 'Booked' })]]);
  await expect.poll(() => onClose.mock.calls.length).toBe(1);
});

test('updates a transaction once something has changed', async () => {
  const transaction = {
    accountId: null,
    amount: -5,
    bookingDate: '2026-12-01',
    categoryId: null,
    counterparty: 'Bakery',
    id: 'bread',
    isTransfer: false,
    purpose: null,
    status: 'Pending',
  } as Transaction;
  const { requests, screen } = await renderForm(<TransactionUpdateForm onClose={onClose} transaction={transaction} />);
  const update = screen.getByRole('button', { name: 'Update transaction' });

  await expect.element(update).toBeDisabled();
  await screen.getByRole('switch', { name: 'Pending' }).click();
  await update.click();

  await expect
    .poll(() => requests)
    .toEqual([
      ['PUT transactions/bread', expect.objectContaining({ amount: -5, counterparty: 'Bakery', status: 'Booked' })],
    ]);
  await expect.poll(() => onClose.mock.calls.length).toBe(1);
});

async function renderForm(form: ReactNode) {
  onClose.mockClear();
  const requests: unknown[] = [];
  const base = 'http://localhost:5000/api/spaces/space/';
  worker.use(
    http.all(`${base}transactions/:id?`, async ({ request }) => {
      if (request.method !== 'GET') {
        requests.push([`${request.method} ${request.url.replace(base, '')}`, await request.json()]);
      }
      return HttpResponse.json({});
    }),
  );
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { staleTime: Infinity } } });
  client.setQueryData(queryKeys.accounts.list('space'), listPage([]));
  client.setQueryData(queryKeys.categories.list('space'), listPage([]));
  const screen = await render(<QueryClientProvider client={client}>{form}</QueryClientProvider>);
  return { requests, screen };
}
