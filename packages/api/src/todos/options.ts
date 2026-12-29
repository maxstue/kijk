import { invalidate } from '@kijk/api/cache';
import { queryKeys } from '@kijk/api/query-keys';
import { mutationOptions, queryOptions } from '@tanstack/react-query';

import { complete, create, getById, getDue, getPlan, list, remove, reopen, skip, update } from './requests';
import type {
  CompleteTodoData,
  CreateTodoRequest,
  ReopenTodoData,
  SkipTodoData,
  TodoPlanQuery,
  TodosQuery,
  UpdateTodoData,
} from './types';

/** Query for the todos that still have a date. */
export const listQueryOptions = (spaceId: string, query: TodosQuery) =>
  queryOptions({
    queryFn: ({ signal }) => list(spaceId, query, signal),
    queryKey: queryKeys.todos.list(spaceId, query),
    // Other members complete todos, too.
    refetchOnWindowFocus: true,
  });

/** Query for the open, expected and done todos per day. */
export const planQueryOptions = (spaceId: string, query: TodoPlanQuery) =>
  queryOptions({
    queryFn: ({ signal }) => getPlan(spaceId, query, signal),
    queryKey: queryKeys.todos.plan(spaceId, query),
    // Other members complete todos, too.
    refetchOnWindowFocus: true,
  });

/** Query for the todos that are due today or overdue. */
export const dueQueryOptions = (spaceId: string, today: string) =>
  queryOptions({
    queryFn: ({ signal }) => getDue(spaceId, today, signal),
    queryKey: queryKeys.todos.due(spaceId, today),
    // Other members complete todos, too.
    refetchOnWindowFocus: true,
  });

/** Query for a todo. */
export const byIdQueryOptions = (spaceId: string, id: string, today: string) =>
  queryOptions({
    queryFn: ({ signal }) => getById(spaceId, id, today, signal),
    queryKey: queryKeys.todos.detail(spaceId, id, today),
    // The edit form reads it once, so it must not start with an outdated date.
    gcTime: 0,
  });

/** Mutation that creates a todo. */
export const createMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationFn: (data: CreateTodoRequest) => create(spaceId, data),
    onSuccess: (_data, _variables, _result, { client }) => invalidate(client, queryKeys.todos.all(spaceId)),
  });

/** Mutation that changes a todo. */
export const updateMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationKey: queryKeys.todos.mutations(spaceId),
    mutationFn: (data: UpdateTodoData) => update(spaceId, data),
    onSuccess: (_data, _variables, _result, { client }) => invalidate(client, queryKeys.todos.all(spaceId)),
  });

/** Mutation that deletes a todo. */
export const deleteMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationKey: queryKeys.todos.mutations(spaceId),
    mutationFn: (id: string) => remove(spaceId, id),
    onSuccess: (_data, _variables, _result, { client }) => invalidate(client, queryKeys.todos.all(spaceId)),
  });

/** Mutation that completes the next date; it also refetches after an error, as someone else was faster. */
export const completeMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationKey: queryKeys.todos.mutations(spaceId),
    mutationFn: (data: CompleteTodoData) => complete(spaceId, data),
    onSettled: (_data, _error, _variables, _result, { client }) => invalidate(client, queryKeys.todos.all(spaceId)),
  });

/** Mutation that skips the next date; it also refetches after an error, as someone else was faster. */
export const skipMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationKey: queryKeys.todos.mutations(spaceId),
    mutationFn: (data: SkipTodoData) => skip(spaceId, data),
    onSettled: (_data, _error, _variables, _result, { client }) => invalidate(client, queryKeys.todos.all(spaceId)),
  });

/** Mutation that undoes a completion; it also refetches after an error, as someone else was faster. */
export const reopenMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationKey: queryKeys.todos.mutations(spaceId),
    mutationFn: (data: ReopenTodoData) => reopen(spaceId, data),
    onSettled: (_data, _error, _variables, _result, { client }) => invalidate(client, queryKeys.todos.all(spaceId)),
  });
