import { expect, test } from 'vite-plus/test';
import { render } from 'vitest-browser-react';

import { BudgetProgress } from './progress';

test.each([
  [7999, '<80%', false, 'spent of'],
  [8000, '80%', false, 'Approaching budget'],
  [9999, '<100%', false, 'Approaching budget'],
  [10000, '100%', false, 'Budget reached'],
  [10001, '>100%', true, '€ over budget'],
  [11200, '112%', true, '€ over budget'],
] as const)('shows usage for %i cents without rounding across thresholds', async (spentCents, label, over, status) => {
  const screen = await render(
    <BudgetProgress showPercentage label='Games budget used' plannedCents={10000} spentCents={spentCents} />,
  );
  const bar = screen.getByRole('progressbar', { name: 'Games budget used' });
  await expect.element(screen.getByText(label, { exact: true })).toBeVisible();
  expect(bar.element().getAttribute('aria-valuetext')?.includes('over budget')).toBe(over);
  expect(Number(bar.element().getAttribute('aria-valuenow'))).toBeLessThanOrEqual(100);
  expect(screen.container.querySelector('svg') !== null).toBe(over);
  const description = bar.element().getAttribute('aria-valuetext');
  expect(description).toContain(label);
  expect(description).toContain(status);
  await screen.unmount();
});

test('labels a zero budget without showing a percentage', async () => {
  const screen = await render(
    <BudgetProgress showPercentage label='Shopping budget used' plannedCents={0} spentCents={500} />,
  );
  await expect.element(screen.getByText('€0 budget')).toBeVisible();
  await expect
    .element(screen.getByRole('progressbar', { name: 'Shopping budget used' }))
    .toHaveAttribute('aria-valuetext', expect.stringContaining('over budget'));
  await screen.unmount();
});
