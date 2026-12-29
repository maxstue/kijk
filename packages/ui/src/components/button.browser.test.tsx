import type {} from 'vite-plus/test/browser-playwright';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { cdp } from 'vite-plus/test/browser';
import { render } from 'vitest-browser-react';

import { Button } from './button';
import { ButtonGroup } from './button-group';

const setTouch = (enabled: boolean) => cdp().send('Emulation.setTouchEmulationEnabled', { enabled });

beforeEach(() => setTouch(true));
afterEach(() => setTouch(false));

test('takes taps in a 44px area around a small button without growing it', async () => {
  const screen = await render(
    <div className='p-10'>
      <Button aria-label='Open menu' size='icon-sm' />
    </div>,
  );
  const button = screen.getByRole('button').element();
  const { bottom, left, right, top, width } = button.getBoundingClientRect();

  expect(window.matchMedia('(pointer: coarse)').matches).toBe(true);
  expect(width).toBe(32);
  expect(document.elementFromPoint(left - 5, top - 5)).toBe(button);
  expect(document.elementFromPoint(right + 5, bottom + 5)).toBe(button);
  expect(document.elementFromPoint(right + 7, bottom - 5)).not.toBe(button);
});

test('keeps the tap areas of joined buttons apart', async () => {
  const screen = await render(
    <ButtonGroup className='m-10'>
      <Button aria-label='Previous' size='icon-sm' />
      <Button aria-label='Next' size='icon-sm' />
    </ButtonGroup>,
  );
  const previous = screen.getByRole('button', { name: 'Previous' }).element();
  const { bottom, right } = previous.getBoundingClientRect();

  expect(document.elementFromPoint(right - 2, bottom + 4)).toBe(previous);
});
