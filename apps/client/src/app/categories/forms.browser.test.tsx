import type { Category } from '@kijk/api/categories/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { expect, test, vi } from 'vite-plus/test';

import { worker } from '@/test/mocks/browser';
import { render } from '@/test/render-space';

import { customCategoryIcon } from './constants';
import { CategoryCreateForm } from './create-form';
import { CategoryUpdateForm } from './update-form';

const onClose = vi.fn<() => void>();

test('creates a category with the default icon', async () => {
  const { requests, screen } = await renderForm(<CategoryCreateForm onClose={onClose} />);
  await screen.getByRole('textbox', { name: 'Name' }).fill('Pets');
  await screen.getByRole('button', { name: 'Add' }).click();

  await expect
    .poll(() => requests)
    .toEqual([['POST categories', { color: '#64748b', icon: customCategoryIcon, kind: 'Expense', name: 'Pets' }]]);
  await expect.poll(() => onClose.mock.calls.length).toBe(1);
});

test('updates a category, which keeps its icon, once something has changed', async () => {
  const category = { color: '#112233', icon: 'car', id: 'car', kind: 'Income', name: 'Car' } as Category;
  const { requests, screen } = await renderForm(<CategoryUpdateForm category={category} onClose={onClose} />);
  const update = screen.getByRole('button', { name: 'Update' });

  await expect.element(update).toBeDisabled();
  await screen.getByRole('textbox', { name: 'Name' }).fill('Mobility');
  await update.click();

  await expect
    .poll(() => requests)
    .toEqual([['PUT categories/car', { color: '#112233', icon: 'car', kind: 'Income', name: 'Mobility' }]]);
  await expect.poll(() => onClose.mock.calls.length).toBe(1);
});

async function renderForm(form: ReactNode) {
  onClose.mockClear();
  const requests: unknown[] = [];
  const base = 'http://localhost:5000/api/spaces/space/';
  worker.use(
    http.all(`${base}categories/:id?`, async ({ request }) => {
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
