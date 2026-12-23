import { expect, test, vi } from 'vite-plus/test';
import { render } from 'vitest-browser-react';

import { formatMonthYear } from '@/shared/utils/months';

import { MonthSwitcher } from './month-switcher';

const onChange = vi.fn<(value: { month: number; year: number }) => void>();
const monthName = (month: number) =>
  new Intl.DateTimeFormat(undefined, { month: 'short' }).format(new Date(2000, month - 1));

test('jumps to any month of another year and back to the current one', async () => {
  const screen = await render(<MonthSwitcher month={1} year={2026} onChange={onChange} />);
  const label = screen.getByRole('button', { name: formatMonthYear(2026, 1) });

  await label.click();
  await expect.element(screen.getByRole('button', { name: monthName(1) })).toHaveAttribute('aria-pressed', 'true');
  await screen.getByRole('button', { name: 'Previous year' }).click();
  await expect.element(screen.getByRole('button', { name: monthName(1) })).toHaveAttribute('aria-pressed', 'false');
  await screen.getByRole('button', { name: monthName(11) }).click();
  expect(onChange).toHaveBeenLastCalledWith({ month: 11, year: 2025 });

  await label.click();
  await screen.getByRole('button', { name: 'Current month' }).click();
  const today = new Date();
  expect(onChange).toHaveBeenLastCalledWith({ month: today.getMonth() + 1, year: today.getFullYear() });
  await expect.element(screen.getByRole('button', { name: 'Current month' })).not.toBeInTheDocument();
});
