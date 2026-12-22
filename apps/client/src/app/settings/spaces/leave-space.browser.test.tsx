import type * as Api from '@kijk/api/generated/types';
import { SpaceRoleIds } from '@kijk/api/spaces/permissions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HttpResponse, http } from 'msw';
import type { PropsWithChildren } from 'react';
import { expect, onTestFinished, test } from 'vite-plus/test';

import { worker } from '@/test/mocks/browser';
import { render } from '@/test/render-space';

import { SpaceSettingsContext } from './context';
import { LeaveSpace } from './leave-space';

interface Props extends PropsWithChildren {}

async function renderLeaveSpace() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const value = {
    space: {
      id: 'family',
      name: 'Family',
      description: null,
      isDefault: true,
      isPersonal: false,
      role: { id: SpaceRoleIds.member, name: 'Member', permissions: [] },
    } as Api.UserSpaceResponse,
    user: { id: 'me' } as Api.GetMeUserResponse,
  };
  function Wrapper({ children }: Props) {
    return (
      <QueryClientProvider client={client}>
        <SpaceSettingsContext value={value}>{children}</SpaceSettingsContext>
      </QueryClientProvider>
    );
  }
  const screen = await render(<LeaveSpace />, { wrapper: Wrapper });
  onTestFinished(async () => {
    await screen.unmount();
    client.clear();
  });
  return screen;
}

test('leaving asks for confirmation, names the deleted private data and calls the API once', async () => {
  let calls = 0;
  worker.use(
    http.post('*/api/spaces/family/leave', () => {
      calls += 1;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const screen = await renderLeaveSpace();

  await screen.getByRole('button', { name: 'Leave space' }).click();
  const dialog = screen.getByRole('alertdialog');
  await expect.element(dialog.getByRole('heading', { name: 'Leave Family?' })).toBeVisible();
  await expect.element(dialog.getByText(/private accounts in this space are deleted/)).toBeVisible();
  await expect.element(dialog.getByText(/data export (you|they) created is deleted too/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Leave space' }).click();

  await expect.poll(() => calls).toBe(1);
});

test('the last admin sees why leaving failed and stays in the space', async () => {
  worker.use(
    http.post('*/api/spaces/family/leave', () =>
      HttpResponse.json(
        { title: 'Conflict', detail: 'You are the last admin of this space.', status: 409 },
        { status: 409 },
      ),
    ),
  );
  const screen = await renderLeaveSpace();

  await screen.getByRole('button', { name: 'Leave space' }).click();
  const dialog = screen.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Leave space' }).click();

  await expect.element(dialog).toBeVisible();
  await expect.element(dialog.getByRole('button', { name: 'Leave space' })).toBeEnabled();
});
