import { themeNames, useThemeStore } from '@kijk/core/stores/theme-store';
import { afterEach, expect, test } from 'vite-plus/test';
import { userEvent } from 'vite-plus/test/browser';
import { render } from 'vitest-browser-react';

import { AppearanceSection } from './section';

afterEach(() => {
  useThemeStore.setState({ mode: 'system', theme: 'default' });
  localStorage.removeItem('kijk-theme');
});

test('offers every theme and stores the chosen one without changing the mode', async () => {
  useThemeStore.setState({ mode: 'dark' });
  const screen = await render(<AppearanceSection />);
  expect(screen.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio').elements()).toHaveLength(
    themeNames.length,
  );
  await expect.element(screen.getByRole('radio', { name: 'Default' })).toBeChecked();

  await expect
    .element(screen.getByRole('radio', { name: 'Paper' }))
    .toHaveAccessibleDescription('Warm tones, serif headings');

  await screen.getByRole('radio', { name: 'Terminal' }).click();

  await expect.element(screen.getByRole('radio', { name: 'Terminal' })).toBeChecked();
  expect(JSON.parse(localStorage.getItem('kijk-theme') ?? '')).toEqual({ mode: 'dark', theme: 'terminal' });
});

test('switches the mode without changing the theme', async () => {
  useThemeStore.setState({ mode: 'light', theme: 'paper' });
  const screen = await render(<AppearanceSection />);
  await expect.element(screen.getByRole('radio', { name: 'Light' })).toBeChecked();

  await screen.getByRole('radio', { name: 'Dark' }).click();

  await expect.element(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
  expect(JSON.parse(localStorage.getItem('kijk-theme') ?? '')).toEqual({ mode: 'dark', theme: 'paper' });
});

test('marks the whole card while its option has keyboard focus', async () => {
  const screen = await render(<AppearanceSection />);
  await userEvent.tab();
  const option = screen.getByRole('radio', { name: 'System' });
  await expect.element(option).toHaveFocus();
  const card = option.element().closest('label')!;
  expect(getComputedStyle(card).outlineStyle).toBe('solid');
  expect(getComputedStyle(card).outlineWidth).toBe('2px');
});
