import type { Account } from '@kijk/api/accounts/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { expect, test, vi } from 'vite-plus/test';

import { worker } from '@/test/mocks/browser';
import { render } from '@/test/render-space';

import { AccountCreateForm } from './create-form';
import { AccountUpdateForm } from './update-form';

const onClose = vi.fn<() => void>();

test('creates an account without the characters of an IBAN', async () => {
  const { requests, screen } = await renderForm(<AccountCreateForm canShare onClose={onClose} showVisibility />);
  await screen.getByRole('textbox', { name: 'Name' }).fill('Savings');
  await screen.getByRole('button', { name: 'Add' }).click();

  await expect
    .poll(() => requests)
    .toEqual([['POST accounts', { ibanLast4: null, name: 'Savings', visibility: 'Shared' }]]);
  await expect.poll(() => onClose.mock.calls.length).toBe(1);
});

test('updates the cash account, which has no IBAN, once something has changed', async () => {
  const cash = { ibanLast4: null, id: 'cash', kind: 'Cash', name: 'Cash', visibility: 'Private' } as Account;
  const { requests, screen } = await renderForm(
    <AccountUpdateForm account={cash} canShare onClose={onClose} showVisibility />,
  );
  const update = screen.getByRole('button', { name: 'Update' });

  await expect.element(update).toBeDisabled();
  await expect.element(screen.getByLabelText(/IBAN/)).not.toBeInTheDocument();
  await screen.getByRole('textbox', { name: 'Name' }).fill('Wallet');
  await update.click();

  await expect
    .poll(() => requests)
    .toEqual([['PUT accounts/cash', { ibanLast4: null, name: 'Wallet', visibility: 'Private' }]]);
  await expect.poll(() => onClose.mock.calls.length).toBe(1);
});

async function renderForm(form: ReactNode) {
  onClose.mockClear();
  const requests: unknown[] = [];
  const base = 'http://localhost:5000/api/spaces/space/';
  worker.use(
    http.all(`${base}accounts/:id?`, async ({ request }) => {
      if (request.method !== 'GET') {
        requests.push([`${request.method} ${request.url.replace(base, '')}`, await request.json()]);
      }
      return HttpResponse.json({});
    }),
  );
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const screen = await render(<QueryClientProvider client={client}>{form}</QueryClientProvider>);
  return { requests, screen };
}
