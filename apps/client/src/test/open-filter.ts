import { expect } from 'vite-plus/test';
import { page, userEvent } from 'vite-plus/test/browser';

/**
 * Opens the options of a property in the filter menu. The keyboard opens the submenu, because the pointer of a test
 * jumps from the property to its options, which can close a submenu that was opened by hovering.
 */
export async function openFilter(label: string) {
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  const property = page.getByRole('menuitem', { name: label });
  await expect.element(property).toBeVisible();
  (property.element() as HTMLElement).focus();
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(property).toHaveAttribute('aria-expanded', 'true');
}
