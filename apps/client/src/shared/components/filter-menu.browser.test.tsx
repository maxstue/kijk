import { Tags } from 'lucide-react';
import { expect, test, vi } from 'vite-plus/test';
import { userEvent } from 'vite-plus/test/browser';
import { render } from 'vitest-browser-react';

import { openFilter } from '@/test/open-filter';

import { FilterMenu } from './filter-menu';

const createOptions = (length: number) =>
  Array.from({ length }, (_, index) => ({ label: `Option ${index}`, value: `${index}` }));

test('has no search field for a short list and closes after a choice', async () => {
  const onChange = vi.fn<(value: string | undefined) => void>();
  const screen = await render(
    <FilterMenu filters={[{ icon: Tags, label: 'Kind', options: createOptions(8), onChange }]} />,
  );

  await openFilter('Kind');
  await expect.element(screen.getByRole('combobox')).not.toBeInTheDocument();
  await screen.getByRole('menuitemradio', { name: 'Option 3' }).click();

  expect(onChange).toHaveBeenCalledWith('3');
  await expect.element(screen.getByRole('menuitemradio').first()).not.toBeInTheDocument();
});

test('searches a long list and closes after a choice', async () => {
  const onChange = vi.fn<(value: string | undefined) => void>();
  const screen = await render(
    <FilterMenu filters={[{ icon: Tags, label: 'Kind', options: createOptions(9), value: '1', onChange }]} />,
  );

  await openFilter('Kind');
  await userEvent.keyboard('nothing');
  await expect.element(screen.getByText('No matches')).toBeVisible();
  await screen.getByRole('combobox').fill('ION 5');
  await userEvent.keyboard('{Enter}');

  expect(onChange).toHaveBeenCalledExactlyOnceWith('5');
  await expect.element(screen.getByRole('combobox')).not.toBeInTheDocument();
});
