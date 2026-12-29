import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { addDays } from 'date-fns';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { getToday, toDay } from '@/shared/utils/days';
import { render } from '@/test/render-space';

import { DueTodos } from './due-todos';

const queryKey = queryKeys.todos.due('space', getToday());
const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });

function renderHint(permissions: string[]) {
  client.setQueryData(queryKeys.users.me, { user: { id: 'user', spaces: [{ id: 'space', role: { permissions } }] } });
  return render(
    <QueryClientProvider client={client}>
      <DueTodos spaceId='space' />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  client.clear();
  vi.useRealTimers();
});

test('names the due todos with their people until all are done', async () => {
  client.setQueryData(queryKey, [
    { id: 'kitchen', name: 'Clean kitchen', personName: 'Max', isMine: true },
    { id: 'linen', name: 'Change bed linen', personName: 'Lena', isMine: false },
    { id: 'fridge', name: 'Clear out fridge', personName: null, isMine: false },
  ]);
  const screen = await renderHint([SpacePermissions.todos.view]);
  const hint = screen.getByRole('region', { name: 'Due todos' });
  await expect
    .element(hint.getByText('3 todos today: Clean kitchen (you), Change bed linen (Lena), Clear out fridge'))
    .toBeVisible();
  await expect.element(hint.getByRole('button', { name: 'Open todos' })).toHaveAttribute('href', '/space/todos');

  client.setQueryData(queryKey, []);
  await expect.element(hint).not.toBeInTheDocument();
});

test('shows the new day when the user returns the next morning', async () => {
  const tomorrow = addDays(new Date(), 1);
  client.setQueryData(queryKey, []);
  client.setQueryData(queryKeys.todos.due('space', toDay(tomorrow)), [
    { id: 'kitchen', name: 'Clean kitchen', personName: null, isMine: false },
  ]);
  const screen = await renderHint([SpacePermissions.todos.view]);
  await expect.element(screen.getByRole('region', { name: 'Due todos' })).not.toBeInTheDocument();

  vi.useFakeTimers({ now: tomorrow, toFake: ['Date'] });
  window.dispatchEvent(new Event('focus'));
  await expect.element(screen.getByText('1 todo today: Clean kitchen')).toBeVisible();
});

test('is not requested for members who cannot see todos', async () => {
  await renderHint([]);
  await expect.poll(() => client.getQueryState(queryKey)).toMatchObject({ fetchStatus: 'idle', status: 'pending' });
});
