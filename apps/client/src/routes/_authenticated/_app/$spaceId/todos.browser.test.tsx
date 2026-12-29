import { queryKeys } from '@kijk/api/query-keys';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import type { Todo, TodoOccurrence } from '@kijk/api/todos/types';
import type { QueryClient } from '@tanstack/react-query';
import { addDays } from 'date-fns';
import { http, HttpResponse } from 'msw';
import { beforeEach, expect, test, vi } from 'vite-plus/test';
import { page, userEvent } from 'vite-plus/test/browser';

import { getWeek } from '@/app/todos/helpers';
import { Route as appRoute } from '@/routes/_authenticated/_app/route';
import { getToday, toDay } from '@/shared/utils/days';
import { formatCalendarDate } from '@/shared/utils/format';
import { worker } from '@/test/mocks/browser';
import { openFilter } from '@/test/open-filter';
import { renderRoute } from '@/test/render-route';

const url = 'http://localhost:5000/api/spaces/space/todos';
const max = { id: '11111111-1111-4111-8111-111111111111', image: null, name: 'Max' };
const lena = { id: '22222222-2222-4222-8222-222222222222', image: null, name: 'Lena' };
const today = getToday();
const yesterday = toDay(addDays(new Date(), -1));

const occurrence: TodoOccurrence = {
  todoId: 'bathroom',
  name: 'Clean bathroom',
  day: today,
  dueOn: yesterday,
  status: 'Overdue',
  person: lena,
  isRepeating: true,
  completionId: null,
  canReopen: false,
};
const done: TodoOccurrence = { ...occurrence, status: 'Done', completionId: 'completion', canReopen: true };
const todo: Todo = {
  id: 'bathroom',
  name: 'Clean bathroom',
  dueOn: yesterday,
  isOverdue: true,
  repeat: { interval: 2, unit: 'Week' },
  assignees: [max, lena],
  nextPerson: lena,
};

const requests = vi.fn<(method: string, path: string, body?: unknown) => void>();
let plan: TodoOccurrence[];
let details: Todo;

beforeEach(async () => {
  await page.viewport(1280, 800);
  details = todo;
  plan = [occurrence, { ...occurrence, todoId: 'planned', name: 'Vacuum', status: 'Planned', person: null }];
  worker.use(
    http.get(`${url}/plan`, ({ request }) => {
      requests('GET', 'plan', Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json(plan);
    }),
    http.get(`${url}/due`, () =>
      HttpResponse.json(
        plan
          .filter(({ status }) => status === 'Overdue')
          .map(({ name, todoId: id }) => ({ id, name, personName: 'Lena', isMine: false })),
      ),
    ),
    http.get(url, () => HttpResponse.json([todo])),
    http.get(`${url}/bathroom`, () => HttpResponse.json(details)),
    http.post(url, async ({ request }) => {
      requests('POST', '', await request.json());
      return HttpResponse.json(todo);
    }),
    http.put(`${url}/bathroom`, async ({ request }) => {
      requests('PUT', 'bathroom', await request.json());
      return HttpResponse.json(todo);
    }),
    http.delete(`${url}/bathroom`, () => {
      requests('DELETE', 'bathroom');
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(`${url}/bathroom/completions`, async ({ request }) => {
      requests('POST', 'completions', await request.json());
      plan = [done];
      return HttpResponse.json({ id: 'completion', nextDueOn: null });
    }),
    http.post(`${url}/bathroom/skips`, async ({ request }) => {
      requests('POST', 'skips', await request.json());
      return HttpResponse.json({ id: 'completion', nextDueOn: null });
    }),
    http.delete(`${url}/bathroom/completions/completion`, () => {
      requests('DELETE', 'completions');
      plan = [occurrence];
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

function seed(permissions: string[] = [SpacePermissions.todos.view, SpacePermissions.todos.manage]) {
  return (client: QueryClient) => {
    client.setQueryData(queryKeys.users.me, {
      status: 'Ready',
      user: {
        id: max.id,
        analyticsConsent: 'Declined',
        spaces: [{ id: 'space', name: 'Home', role: { permissions } }],
      },
    });
    client.setQueryData(queryKeys.users.features, { finances: true });
    client.setQueryData(queryKeys.users.invitations, []);
    client.setQueryData(queryKeys.users.guide, {
      guideVersion: 1,
      guideCompletedVersion: 1,
      guideCompletedSteps: [],
      guideCompletedAt: '2026-01-01T00:00:00Z',
    });
    client.setQueryData(
      queryKeys.spaces.members('space'),
      [max, lena].map(({ id, name }) => ({ userId: id, name, isCurrentUser: id === max.id, role: { name: 'Admin' } })),
    );
  };
}

const renderTodos = (search = '', permissions?: string[]) =>
  renderRoute({
    initialEntry: `/space/todos${search}`,
    overviewRoute: appRoute,
    preserveAppLayout: true,
    seedQueryClient: seed(permissions),
  });

test('completes, reopens and skips the next date in the week', async () => {
  await renderTodos();
  const checkbox = page.getByRole('checkbox', { name: 'Clean bathroom' });

  await expect.element(page.getByText('since', { exact: false })).toBeVisible();
  await expect.element(page.getByRole('checkbox', { name: 'Vacuum' })).toBeDisabled();
  const [start, , , , , , end] = getWeek(today);
  expect(requests).toHaveBeenCalledWith('GET', 'plan', { start, end, today });

  await expect.element(page.getByText('1 due')).toBeVisible();

  await checkbox.click();
  await expect.element(checkbox).toBeChecked();
  await expect.element(page.getByText('1 due')).not.toBeInTheDocument();
  expect(requests).toHaveBeenCalledWith('POST', 'completions', { dueOn: yesterday, today });
  await expect.element(page.getByRole('checkbox', { name: 'Vacuum' })).not.toBeInTheDocument();

  await checkbox.click();
  await expect.element(checkbox).not.toBeChecked();
  expect(requests).toHaveBeenCalledWith('DELETE', 'completions');

  await page.getByRole('button', { name: 'Actions for Clean bathroom' }).click();
  await page.getByRole('menuitem', { name: 'Skip this time' }).click();
  await expect.poll(() => requests.mock.calls).toContainEqual(['POST', 'skips', { dueOn: yesterday, today }]);
});

test('switches the week, the person and the view in the URL', async () => {
  const { router } = await renderTodos();
  const [monday] = getWeek(toDay(addDays(new Date(), 7)));

  await page.getByRole('button', { name: 'Next week' }).click();
  await expect.poll(() => router.state.location.search).toEqual({ week: monday });
  await openFilter('Person');
  await page.getByRole('menuitemradio', { name: 'Lena' }).click();
  await expect
    .poll(() => requests.mock.lastCall)
    .toEqual(['GET', 'plan', { start: monday, end: getWeek(monday)[6], personId: lena.id, today }]);

  await page.getByRole('button', { name: 'Display' }).click();
  await page.getByRole('button', { name: 'All todos' }).click();
  const row = page.getByRole('row', { name: /Clean bathroom/ });
  await expect.element(row).toMatchTextContent(/Every 2 weeks/);
  await expect.element(row).toMatchTextContent(/Max and Lena · in turns/);
  await expect.element(row).toMatchTextContent(/Overdue/);
});

test('adds a todo with its own rhythm and several people', async () => {
  await renderTodos();
  await page.getByRole('button', { name: 'Add todo' }).click();
  const dialog = page.getByRole('dialog');

  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect.element(dialog.getByText('Enter a name')).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Todo' }).fill('Descale kettle');
  await dialog.getByRole('combobox', { name: 'Repeats' }).click();
  await page.getByRole('option', { name: 'Custom…' }).click();
  await dialog.getByRole('spinbutton', { name: 'Every' }).fill('6');
  await expect.element(dialog.getByText('Anyone can do it.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Lena' }).click();
  await dialog.getByRole('button', { name: 'Max' }).click();
  await expect.element(dialog.getByText('Lena and Max take turns. Lena is next.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();

  await expect.element(dialog).not.toBeInTheDocument();
  expect(requests).toHaveBeenCalledWith('POST', '', {
    name: 'Descale kettle',
    dueOn: today,
    repeat: { interval: 6, unit: 'Week' },
    assigneeIds: [lena.id, max.id],
  });
});

test('changes and deletes a todo', async () => {
  await renderTodos('?view=list');
  const menu = page.getByRole('button', { name: 'Actions for Clean bathroom' });

  await menu.click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  await expect.element(dialog.getByText('Max and Lena take turns. Lena is next.')).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Todo' }).fill('Clean kitchen');
  await userEvent.keyboard('{Enter}');
  await expect.element(dialog).not.toBeInTheDocument();
  expect(requests).toHaveBeenCalledWith('PUT', 'bathroom', {
    name: 'Clean kitchen',
    currentDueOn: yesterday,
    dueOn: yesterday,
    repeat: { interval: 2, unit: 'Week' },
    assigneeIds: [max.id, lena.id],
  });

  await menu.click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect.element(page.getByRole('alertdialog')).not.toBeInTheDocument();
  expect(requests).toHaveBeenCalledWith('DELETE', 'bathroom');
});

test('the edit form always starts with the current date', async () => {
  await renderTodos('?view=list');
  const dialog = page.getByRole('dialog');
  async function openForm() {
    await page.getByRole('button', { name: 'Actions for Clean bathroom' }).click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
  }

  await openForm();
  await expect.element(dialog.getByRole('button', { name: formatCalendarDate(yesterday) })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  // Meanwhile, the todo is done; suspended queries stay cached for a second.
  details = { ...todo, dueOn: '2030-01-15' };
  await new Promise((resolve) => setTimeout(resolve, 1100));

  await openForm();
  await expect.element(dialog.getByRole('button', { name: formatCalendarDate('2030-01-15') })).toBeVisible();
});

test('sends the date the user saw, even if the todo is loaded again meanwhile', async () => {
  const { queryClient } = await renderTodos('?view=list');
  await page.getByRole('button', { name: 'Actions for Clean bathroom' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Todo' }).fill('Clean kitchen');

  details = { ...todo, dueOn: '2030-01-15' };
  await queryClient.invalidateQueries({ queryKey: queryKeys.todos.all('space') });
  await dialog.getByRole('button', { name: 'Save' }).click();

  await expect
    .poll(() => requests.mock.lastCall)
    .toEqual(['PUT', 'bathroom', expect.objectContaining({ currentDueOn: yesterday, dueOn: yesterday })]);
});

test('offers another try when the todo cannot be loaded', async () => {
  worker.use(
    http.get(`${url}/bathroom`, () => HttpResponse.json({ title: 'Broken' }, { status: 400 }), { once: true }),
  );
  await renderTodos('?view=list');
  await page.getByRole('button', { name: 'Actions for Clean bathroom' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();

  await page.getByRole('dialog').getByRole('button', { name: 'Try again' }).click();
  await expect.element(page.getByRole('dialog').getByRole('textbox', { name: 'Todo' })).toHaveValue('Clean bathroom');
});

test('deletes a todo without repetition after it is done', async () => {
  plan = [{ ...done, isRepeating: false }];
  await renderTodos();
  await page.getByRole('button', { name: 'Actions for Clean bathroom' }).click();
  await expect.element(page.getByRole('menuitem', { name: 'Edit' })).not.toBeInTheDocument();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();

  await expect.poll(() => requests.mock.calls).toContainEqual(['DELETE', 'bathroom']);
});

test('explains an empty week by the filter for a person', async () => {
  plan = [];
  await renderTodos(`?person=${lena.id}`);

  await expect.element(page.getByText('Clear the filter to see the todos of everyone.')).toBeVisible();
});

test('says who is next when the current person is taken out', async () => {
  const cleo = { id: '33333333-3333-4333-8333-333333333333', image: null, name: 'Cleo' };
  details = { ...todo, assignees: [max, lena, cleo] };
  await renderRoute({
    initialEntry: '/space/todos?view=list',
    overviewRoute: appRoute,
    preserveAppLayout: true,
    seedQueryClient: (client) => {
      seed()(client);
      client.setQueryData(
        queryKeys.spaces.members('space'),
        details.assignees.map(({ id, name }) => ({ userId: id, name })),
      );
    },
  });
  await page.getByRole('button', { name: 'Actions for Clean bathroom' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  await expect.element(dialog.getByText('Max, Lena, and Cleo take turns. Lena is next.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Lena' }).click();
  await expect.element(dialog.getByText('Max and Cleo take turns. Cleo is next.')).toBeVisible();
});

test('members without the permission only see todos', async () => {
  await renderTodos('', [SpacePermissions.todos.view]);

  await expect.element(page.getByRole('checkbox', { name: 'Clean bathroom' })).toBeDisabled();
  await expect.element(page.getByRole('button', { name: 'Add todo' })).toBeDisabled();
  await expect.element(page.getByRole('button', { name: 'Actions for Clean bathroom' })).not.toBeInTheDocument();
});

test('phones list the days with open todos and collect the done ones below', async () => {
  await page.viewport(390, 800);
  plan = [occurrence, { ...done, todoId: 'done', name: 'Water plants' }];
  await renderTodos();
  await expect.element(page.getByText('Nothing left to do.')).not.toBeInTheDocument();

  await expect.element(page.getByRole('checkbox', { name: 'Clean bathroom' })).toBeVisible();
  await expect.element(page.getByRole('checkbox', { name: 'Water plants' })).not.toBeInTheDocument();
  await page.getByRole('button', { name: '1 done' }).click();
  await expect.element(page.getByRole('checkbox', { name: 'Water plants' })).toBeVisible();
});

test('phones keep today when nothing is left to do', async () => {
  await page.viewport(390, 800);
  plan = [done];
  await renderTodos();

  await expect.element(page.getByText('Nothing left to do.')).toBeVisible();
});
