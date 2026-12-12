import { queryKeys } from '@kijk/api/query-keys';
import * as usersApi from '@kijk/api/users/requests';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, onTestFinished, test, vi } from 'vite-plus/test';
import { render } from 'vitest-browser-react';

import { PrivacyForm } from './privacy-form';

vi.mock('@kijk/api/users/requests', { spy: true });

test('invitation emails require an explicit opt-in and Save', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(queryKeys.users.me, { status: 'Ready', user: { invitationEmailsEnabled: false } });
  vi.mocked(usersApi.update).mockImplementation(() => new Promise(() => {}));
  const screen = await render(
    <QueryClientProvider client={client}>
      <PrivacyForm />
    </QueryClientProvider>,
  );
  onTestFinished(async () => {
    await screen.unmount();
    client.clear();
    vi.mocked(usersApi.update).mockReset();
  });

  const toggle = screen.getByRole('switch', { name: 'Invitation emails' });
  await expect.element(toggle).not.toBeChecked();
  await toggle.click();
  expect(usersApi.update).not.toHaveBeenCalled();
  await screen.getByRole('button', { name: 'Save' }).click();
  await vi.waitFor(() =>
    expect(vi.mocked(usersApi.update).mock.calls[0]?.[0]).toEqual({
      invitationEmailsEnabled: true,
      aiEnabled: null,
      analyticsConsent: null,
      sensitiveDataConsent: null,
    }),
  );
});
