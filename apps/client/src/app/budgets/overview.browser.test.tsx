import { queryKeys } from '@kijk/api/query-keys';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { expect, test, vi } from 'vite-plus/test';
import { page, userEvent } from 'vite-plus/test/browser';

import { formatStringToCurrency } from '@/shared/utils/format';
import { listPage } from '@/test/list-page';
import { render } from '@/test/render-space';

import { CreateBudgetForm } from './create-form';
import { BudgetOverview as Overview } from './overview';
import { useBudgetAdjustments } from './use-adjustments';

interface Props extends Omit<ComponentProps<typeof Overview>, 'drafts' | 'onAdjust'> {
  withForm?: boolean;
}

function BudgetOverview({ withForm, ...props }: Props) {
  const { drafts, adjust } = useBudgetAdjustments(props.year, props.month);
  return (
    <>
      <Overview adjusting {...props} drafts={drafts} onAdjust={adjust} />
      {withForm && (
        <CreateBudgetForm
          drafts={drafts}
          month={props.month}
          year={props.year}
          categoryId='games'
          onClose={vi.fn<() => void>()}
        />
      )}
    </>
  );
}

const permission = vi.hoisted(() => vi.fn<() => boolean>(() => true));
vi.mock('@/shared/hooks/use-space-permission', () => ({ useSpacePermission: permission }));
const reload = vi.hoisted(() => vi.fn<() => Promise<unknown>>());
const save = vi.hoisted(() => vi.fn<() => Promise<unknown>>());
vi.mock('@kijk/api/budgets/requests', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@kijk/api/budgets/requests')>()),
  setFromMonth: save,
  getOverview: reload,
}));

const categories = [
  {
    budget: '100',
    budgetVisibility: 'Private',
    categoryId: 'games',
    color: '#16a34a',
    isExceeded: false,
    name: 'Games',
    pending: 0,
    remaining: '65',
    spent: '35',
    utilizationPercentage: 35,
  },
  {
    budget: 0,
    budgetVisibility: 'Shared',
    categoryId: 'shopping',
    color: '#db2777',
    isExceeded: true,
    name: 'Shopping',
    pending: 0,
    remaining: -5,
    spent: 5,
    utilizationPercentage: 100,
  },
  {
    budget: null,
    categoryId: 'groceries',
    color: '#16a34a',
    isExceeded: false,
    name: 'Groceries',
    pending: 0,
    remaining: null,
    spent: 300,
    utilizationPercentage: null,
  },
];

function createClient(selectedCategories = categories) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(queryKeys.budgets.overview('space', 2026, 10), {
    categories: selectedCategories,
    income: 0,
    pendingExpenses: 0,
    totalBudget: selectedCategories === categories ? '100' : 0,
    totalSpent: selectedCategories === categories ? 340 : 300,
    uncategorizedExpenses: 0,
    uncategorizedIncome: 0,
  });
  return client;
}

test('defaults to planned budgets, includes zero budgets and limits totals to budgeted categories', async () => {
  const client = createClient();
  const screen = await render(
    <QueryClientProvider client={client}>
      <BudgetOverview month={10} year={2026} />
    </QueryClientProvider>,
  );

  await expect.element(screen.getByText('Games', { exact: true })).toBeVisible();
  await expect.element(screen.getByText('Shopping', { exact: true })).toBeVisible();
  await expect.element(screen.getByText('Groceries', { exact: true })).not.toBeInTheDocument();
  await expect.element(screen.getByText('No budget', { exact: true })).not.toBeInTheDocument();
  await expect.element(screen.getByText(formatStringToCurrency(40), { exact: true })).toBeVisible();
  await expect.element(screen.getByText(formatStringToCurrency(60), { exact: true })).toBeVisible();
  await screen.unmount();
  client.clear();
});

test('shows pending expenses on demand and returns keyboard focus when dismissed', async () => {
  const client = createClient(
    categories.map((category) => (category.categoryId === 'games' ? { ...category, pending: 12.5 } : category)),
  );
  const screen = await render(
    <QueryClientProvider client={client}>
      <BudgetOverview month={10} year={2026} />
    </QueryClientProvider>,
  );
  const amount = formatStringToCurrency(12.5);
  const trigger = screen.getByRole('button', { name: `Pending expenses for Games: ${amount}` });
  const title = screen.getByText(`${amount} pending`, { exact: true });

  await expect.element(trigger).toBeVisible();
  await expect.element(screen.getByRole('button', { name: /Pending expenses for Shopping/ })).not.toBeInTheDocument();
  await expect.element(title).not.toBeInTheDocument();
  trigger.element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(title).toBeVisible();
  expect(trigger.element().getAttribute('aria-expanded')).toBe('true');
  await expect.element(screen.getByText('These expenses are included in spending totals once booked.')).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(title).not.toBeInTheDocument();
  await expect.element(trigger).toHaveFocus();
  await screen.unmount();
  client.clear();
});

test('category spending includes categories with and without budgets and their combined spending', async () => {
  const client = createClient();
  const screen = await render(
    <QueryClientProvider client={client}>
      <BudgetOverview month={10} view='spending' year={2026} />
    </QueryClientProvider>,
  );

  await expect.element(screen.getByText('Games', { exact: true })).toBeVisible();
  await expect.element(screen.getByText('Groceries', { exact: true })).toBeVisible();
  await expect.element(screen.getByText(formatStringToCurrency(340), { exact: true })).toBeVisible();
  await expect.element(screen.getByText(`${formatStringToCurrency(300)} spent`, { exact: true })).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Set budget for Groceries', exact: true })).toBeVisible();
  await expect.element(screen.getByRole('progressbar')).not.toBeInTheDocument();
  await screen.unmount();
  client.clear();
});

test('shows the budget empty state even when unbudgeted categories have spending', async () => {
  const client = createClient(categories.filter((category) => category.budget === null));
  const screen = await render(
    <QueryClientProvider client={client}>
      <BudgetOverview month={10} year={2026} />
    </QueryClientProvider>,
  );

  await expect.element(screen.getByText('No budgets this month', { exact: true })).toBeVisible();
  await expect.element(screen.getByText('Groceries', { exact: true })).not.toBeInTheDocument();
  await expect.element(screen.getByRole('progressbar')).not.toBeInTheDocument();
  await screen.unmount();
  client.clear();
});

test('previews rapid adjustments together and restores the original amount after a failed save', async () => {
  save.mockReset().mockRejectedValue(new Error('Offline'));
  const client = createClient();
  const screen = await render(
    <QueryClientProvider client={client}>
      <BudgetOverview month={10} year={2026} />
    </QueryClientProvider>,
  );
  const progress = screen.getByRole('progressbar', { name: 'Monthly budget used' });
  await expect.element(progress).toHaveAttribute('aria-valuenow', '40');
  const increase = screen.getByRole('button', { name: 'Increase Games budget by €10' });
  await increase.click();
  await increase.click();
  await expect.element(screen.getByText(formatStringToCurrency(120), { exact: true })).toBeVisible();
  expect(save).not.toHaveBeenCalled();
  await expect.element(screen.getByRole('button', { name: 'Change budget for Games' })).toBeDisabled();
  await expect.poll(() => save.mock.calls.length).toBe(1);
  expect(save).toHaveBeenCalledWith('space', {
    categoryId: 'games',
    amount: 120,
    visibility: 'Private',
    active: true,
    validFrom: '2026-10-01',
  });
  await expect.element(progress).toHaveAttribute('aria-valuenow', '40');
  await expect.element(screen.getByRole('button', { name: 'Decrease Shopping budget by €10' })).toBeDisabled();
  await screen.unmount();
  client.clear();
});

test('does not create a version when the adjustment is reversed', async () => {
  save.mockClear();
  const client = createClient();
  const screen = await render(
    <QueryClientProvider client={client}>
      <BudgetOverview month={10} year={2026} />
    </QueryClientProvider>,
  );
  await screen.getByRole('button', { name: 'Increase Games budget by €10' }).click();
  await screen.getByRole('button', { name: 'Decrease Games budget by €10' }).click();
  await expect.element(screen.getByRole('button', { name: 'Change budget for Games' })).toBeEnabled();
  await screen.unmount();
  expect(save).not.toHaveBeenCalled();
  client.clear();
});

test('viewers see balances without adjustment controls', async ({ onTestFinished }) => {
  permission.mockReturnValue(false);
  onTestFinished(() => {
    permission.mockReturnValue(true);
  });
  const client = createClient();
  const screen = await render(
    <QueryClientProvider client={client}>
      <BudgetOverview month={10} year={2026} />
    </QueryClientProvider>,
  );
  await expect.element(screen.getByRole('button', { name: 'Change budget for Games' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Increase|Decrease/ }).query()).toBeNull();
  await screen.unmount();
  client.clear();
});

test('keeps rapid adjustments independent and reconciles the refreshed server amounts', async () => {
  const client = createClient();
  const updated = categories.map((item) => ({
    ...item,
    budget: item.categoryId === 'games' ? 111 : item.categoryId === 'shopping' ? 10 : null,
  }));
  reload.mockResolvedValue({ categories: updated });
  save.mockReset().mockResolvedValue({});
  const screen = await render(
    <QueryClientProvider client={client}>
      <BudgetOverview month={10} year={2026} />
    </QueryClientProvider>,
  );
  await screen.getByRole('button', { name: 'Increase Games budget by €10' }).click();
  await screen.getByRole('button', { name: 'Increase Shopping budget by €10' }).click();
  await expect.poll(() => save.mock.calls.length).toBe(2);
  expect(save).toHaveBeenCalledWith('space', expect.objectContaining({ categoryId: 'games', amount: 110 }));
  expect(save).toHaveBeenCalledWith('space', expect.objectContaining({ categoryId: 'shopping', amount: 10 }));
  await expect.element(screen.getByText(formatStringToCurrency(111), { exact: true })).toBeVisible();
  await screen.unmount();
  client.clear();
});

test('keeps a confirmed amount when refreshing fails and adjusts from it next', async () => {
  const client = createClient();
  client.setDefaultOptions({ queries: { staleTime: Infinity, retry: false } });
  save
    .mockReset()
    .mockResolvedValueOnce({ id: 'budget', categoryId: 'games', amount: 110, active: true, visibility: 'Private' })
    .mockResolvedValueOnce({ id: 'budget', categoryId: 'games', amount: 120, active: true, visibility: 'Private' });
  reload.mockReset().mockRejectedValue(new Error('Offline'));
  const screen = await render(
    <QueryClientProvider client={client}>
      <BudgetOverview month={10} year={2026} />
    </QueryClientProvider>,
  );
  const plus = screen.getByRole('button', { name: 'Increase Games budget by €10' });
  await plus.click();
  await expect.poll(() => reload.mock.calls.length).toBe(1);
  await expect.element(plus).toBeEnabled();
  await expect.element(screen.getByText(formatStringToCurrency(110), { exact: true })).toBeVisible();
  await plus.click();
  await expect.poll(() => save.mock.calls.length).toBe(2);
  expect(save).toHaveBeenLastCalledWith('space', expect.objectContaining({ amount: 120 }));
  await screen.unmount();
  client.clear();
});

test('keeps the form locked through debounce, mutation and refetch', async () => {
  const client = createClient();
  client.setQueryData(queryKeys.categories.list('space'), listPage([{ id: 'games', name: 'Games', kind: 'Expense' }]));
  const write = Promise.withResolvers<unknown>();
  const refresh = Promise.withResolvers<unknown>();
  save.mockReset().mockReturnValue(write.promise);
  reload.mockReset().mockReturnValue(refresh.promise);
  const screen = await render(
    <QueryClientProvider client={client}>
      <BudgetOverview month={10} year={2026} withForm />
    </QueryClientProvider>,
  );
  const submit = screen.getByRole('button', { name: 'Save budget' });
  await screen.getByRole('button', { name: 'Increase Games budget by €10' }).click();
  await expect.element(submit).toBeDisabled();
  expect(save).not.toHaveBeenCalled();
  await expect.poll(() => save.mock.calls.length).toBe(1);
  await expect.element(submit).toBeDisabled();
  write.resolve({});
  await expect.poll(() => reload.mock.calls.length).toBe(1);
  await expect.element(submit).toBeDisabled();
  refresh.resolve({ categories });
  await expect.element(submit).toBeEnabled();
  await screen.unmount();
  client.clear();
});

test('adjusting a budget leaves the next tap target in place', async () => {
  const client = createClient();
  const screen = await render(
    <QueryClientProvider client={client}>
      <div className='p-4'>
        <BudgetOverview month={10} year={2026} />
      </div>
    </QueryClientProvider>,
  );
  const plus = screen.getByRole('button', { name: 'Increase Games budget by €10' });
  for (const width of [320, 390, 515, 530, 540, 547, 562, 572, 780]) {
    await page.viewport(width, 800);
    const before = plus.element().getBoundingClientRect();
    await plus.click();
    await expect.element(screen.getByText('Saving Games budget…')).toBeInTheDocument();
    const after = plus.element().getBoundingClientRect();
    expect([after.x, after.y]).toEqual([before.x, before.y]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    await screen.getByRole('button', { name: 'Decrease Games budget by €10' }).click();
  }
  await screen.unmount();
  client.clear();
});
