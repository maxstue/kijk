import * as accountsApi from '@kijk/api/accounts/requests';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { setupApiClient } from './api-client';

const logs = vi.hoisted(() => ({ logBffUnreachable: vi.fn<(method: string) => void>() }));
vi.mock('./technical-logs', () => logs);

afterEach(() => {
  vi.unstubAllGlobals();
  logs.logBffUnreachable.mockReset();
});

function failWith(failure: Error) {
  vi.stubGlobal('location', { origin: 'https://kijk.example' });
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(failure));
  setupApiClient();
  return expect(accountsApi.remove('secret', 'account')).rejects.toBe(failure);
}

test('logs a request that never reached the BFF only by its method', async () => {
  await failWith(new TypeError('Failed to fetch'));
  await vi.waitFor(() => expect(logs.logBffUnreachable).toHaveBeenCalledWith('DELETE'));
});

test('does not log an aborted request', async () => {
  await failWith(new DOMException('Aborted', 'AbortError'));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(logs.logBffUnreachable).not.toHaveBeenCalled();
});
