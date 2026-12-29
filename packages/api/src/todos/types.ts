import type * as Api from '@kijk/api/generated/types';

/** A household todo with its next date. */
export type Todo = Api.TodoResponse;
/** A todo on a day of the plan. */
export type TodoOccurrence = Api.TodoOccurrenceResponse;
/** A member who does a todo. */
export type TodoPerson = Api.TodoPersonResponse;
/** A date that has just been done or skipped. */
export type TodoCompletion = Api.TodoCompletionResponse;
/** How often a todo repeats. */
export type TodoRepeat = Api.TodoRepeat;
/** Payload for creating a todo. */
export type CreateTodoRequest = Api.CreateTodoRequest;

/** Variables of the update-todo mutation. */
export interface UpdateTodoData {
  id: string;
  todo: Api.UpdateTodoRequest;
}

/** Variables of the mutation that completes the next date of a todo. */
export interface CompleteTodoData {
  id: string;
  completion: Api.CompleteTodoRequest;
}

/** Variables of the mutation that skips the next date of a todo. */
export interface SkipTodoData {
  id: string;
  skip: Api.SkipTodoRequest;
}

/** Variables of the mutation that undoes a completion. */
export interface ReopenTodoData {
  id: string;
  completionId: string;
}

/** Filters of the list; `today` is the user's current day. */
export type TodosQuery = Api.TodosListQuery;
/** Range and filters of the plan; `today` is the user's current day. */
export type TodoPlanQuery = Api.TodosPlanQuery;
