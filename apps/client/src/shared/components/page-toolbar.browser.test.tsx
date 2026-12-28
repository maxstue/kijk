import '@kijk/ui/globals.css';
import { Button } from '@kijk/ui/components/button';
import { expect, onTestFinished, test } from 'vite-plus/test';
import { render } from 'vitest-browser-react';
import { page } from 'vitest/browser';

import { HeaderActionsProvider, HeaderActionsSlot } from './header-actions';
import { PageAddButton } from './page-header';
import { PageToolbar, PageToolbarActions, PageToolbarControls } from './page-toolbar';

test.each([360, 800, 1024])(
  'keeps the controls in one row and shows the actions in the header at %i px',
  async (width) => {
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    await page.viewport(width, 768);
    onTestFinished(() => page.viewport(viewport.width, viewport.height));
    const screen = await render(
      <HeaderActionsProvider>
        <header>
          <HeaderActionsSlot />
        </header>
        <PageToolbar>
          <PageToolbarControls>
            <Button variant='outline'>Filters</Button>
          </PageToolbarControls>
          <PageToolbarActions>
            <PageAddButton>Add transaction</PageAddButton>
          </PageToolbarActions>
        </PageToolbar>
      </HeaderActionsProvider>,
    );
    onTestFinished(() => screen.unmount());
    const header = screen.getByRole('banner');
    const action = screen.getByRole('button', { name: 'Add transaction' });
    const controls = screen.getByRole('button', { name: 'Filters' });

    await expect.poll(() => header.element().contains(action.element())).toBe(true);
    // Phones only show the icon, the name stays for screen readers.
    await expect.poll(() => action.element().getBoundingClientRect().width < 50).toBe(width < 768);
    const toolbar = controls.element().closest('[data-slot="page-toolbar"]')!;
    await expect
      .poll(() => toolbar.getBoundingClientRect().height - controls.element().getBoundingClientRect().height)
      .toBe(0);
  },
);
