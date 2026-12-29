import { apiClient } from '@kijk/api/client';
import {
  todosComplete,
  todosCreate,
  todosDelete,
  todosDetails,
  todosDue,
  todosList,
  todosPlan,
  todosReopen,
  todosSkip,
  todosUpdate,
} from '@kijk/api/generated/sdk';

import type {
  CompleteTodoData,
  CreateTodoRequest,
  ReopenTodoData,
  SkipTodoData,
  TodoPlanQuery,
  TodosQuery,
  UpdateTodoData,
} from './types';

/** Loads the todos that still have a date, the next ones first. */
export async function list(spaceId: string, query: TodosQuery, signal?: AbortSignal) {
  return todosList({ client: apiClient(), path: { spaceId }, query, signal });
}

/** Loads the open, expected and done todos per day. */
export async function getPlan(spaceId: string, query: TodoPlanQuery, signal?: AbortSignal) {
  return todosPlan({ client: apiClient(), path: { spaceId }, query, signal });
}

/** Loads the todos that are due today or overdue, the current user's first. */
export async function getDue(spaceId: string, today: string, signal?: AbortSignal) {
  return todosDue({ client: apiClient(), path: { spaceId }, query: { today }, signal });
}

/** Loads a todo. */
export async function getById(spaceId: string, id: string, today: string, signal?: AbortSignal) {
  return todosDetails({ client: apiClient(), path: { spaceId, id }, query: { today }, signal });
}

/** Creates a todo. */
export async function create(spaceId: string, data: CreateTodoRequest, signal?: AbortSignal) {
  return todosCreate({ client: apiClient(), path: { spaceId }, body: data, signal });
}

/** Changes a todo. */
export async function update(spaceId: string, data: UpdateTodoData, signal?: AbortSignal) {
  return todosUpdate({ client: apiClient(), path: { spaceId, id: data.id }, body: data.todo, signal });
}

/** Deletes a todo with its history. */
export async function remove(spaceId: string, id: string, signal?: AbortSignal) {
  await todosDelete({ client: apiClient(), path: { spaceId, id }, signal });
}

/** Completes the next date of a todo. */
export async function complete(spaceId: string, data: CompleteTodoData, signal?: AbortSignal) {
  return todosComplete({ client: apiClient(), path: { spaceId, id: data.id }, body: data.completion, signal });
}

/** Leaves out the next date of a repeating todo. */
export async function skip(spaceId: string, data: SkipTodoData, signal?: AbortSignal) {
  return todosSkip({ client: apiClient(), path: { spaceId, id: data.id }, body: data.skip, signal });
}

/** Undoes the latest completed or skipped date of a todo. */
export async function reopen(spaceId: string, { completionId, id }: ReopenTodoData, signal?: AbortSignal) {
  await todosReopen({ client: apiClient(), path: { spaceId, id, completionId }, signal });
}
