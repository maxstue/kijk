import type { AccountSort } from '@kijk/api/accounts/types';
import type { CategorySort } from '@kijk/api/categories/types';
import type { CategoryRuleSort } from '@kijk/api/category-rules/types';
import type { ImportsQuery, ImportCandidatesQuery, ImportPreviewParams } from '@kijk/api/imports/types';
import type { LimitsQuery } from '@kijk/api/limits/types';
import type { ListQuery } from '@kijk/api/paging';
import type { ResourceSort } from '@kijk/api/resources/types';
import type { TodoPlanQuery, TodosQuery } from '@kijk/api/todos/types';
import type { TransactionPageQuery } from '@kijk/api/transactions/types';

/** First key part of every query that belongs to one space. */
export const spaceKeyRoot = 'space';

/** Root of all queries of a space; removing it drops every cached piece of data of the space. */
const space = (spaceId: string) => [spaceKeyRoot, spaceId] as const;

const users = {
  export: ['users', 'export'] as const,
  guide: ['users', 'guide'] as const,
  features: ['users', 'features'] as const,
  invitations: ['users', 'invitations'] as const,
  me: ['users', 'me'] as const,
};

const spaces = {
  all: ['spaces'] as const,
  invitations: (spaceId: string) => [...space(spaceId), 'invitations'] as const,
  members: (spaceId: string) => [...space(spaceId), 'members'] as const,
  roles: () => [...spaces.all, 'roles'] as const,
};

const resources = {
  all: (spaceId: string) => [...space(spaceId), 'resources'] as const,
  detail: (spaceId: string, id: string) => [...resources.all(spaceId), 'detail', id] as const,
  list: (spaceId: string, query: ListQuery<ResourceSort> = {}) => [...resources.all(spaceId), 'list', query] as const,
};

const consumptions = {
  all: (spaceId: string) => [...space(spaceId), 'consumptions'] as const,
  byAll: (spaceId: string) => [...consumptions.all(spaceId), 'usage', 'getBy'] as const,
  by: (spaceId: string, year: string) => [...consumptions.byAll(spaceId), year] as const,
  detail: (spaceId: string, id: string) => [...consumptions.all(spaceId), 'detail', id] as const,
  references: (spaceId: string, day: string, entryId?: string) =>
    [...consumptions.referencesAll(spaceId), day, entryId] as const,
  referencesAll: (spaceId: string) => [...consumptions.all(spaceId), 'references'] as const,
  stats: (spaceId: string, year?: string, month?: string) => [...consumptions.statsAll(spaceId), year, month] as const,
  statsAll: (spaceId: string) => [...consumptions.all(spaceId), 'stats'] as const,
  years: (spaceId: string) => [...consumptions.all(spaceId), 'years'] as const,
};

const meters = {
  all: (spaceId: string) => [...space(spaceId), 'meters'] as const,
  counts: (spaceId: string) => [...meters.all(spaceId), 'counts'] as const,
};

const costs = {
  all: (spaceId: string) => [...space(spaceId), 'costs'] as const,
};

const limits = {
  all: (spaceId: string) => [...space(spaceId), 'limits'] as const,
  list: (spaceId: string, query: LimitsQuery = {}) => [...limits.all(spaceId), 'list', query] as const,
};

const categories = {
  all: (spaceId: string) => [...space(spaceId), 'categories'] as const,
  list: (spaceId: string, query: ListQuery<CategorySort> = {}) => [...categories.all(spaceId), 'list', query] as const,
};

const accounts = {
  all: (spaceId: string) => [...space(spaceId), 'accounts'] as const,
  list: (spaceId: string, query: ListQuery<AccountSort> = {}) => [...accounts.all(spaceId), 'list', query] as const,
};

const budgets = {
  all: (spaceId: string) => [...space(spaceId), 'budgets'] as const,
  list: (spaceId: string) => [...budgets.all(spaceId), 'list'] as const,
  overview: (spaceId: string, year: number, month: number) =>
    [...budgets.all(spaceId), 'overview', year, month] as const,
  statistics: (spaceId: string, year: number, month: number, months: number) =>
    [...budgets.all(spaceId), 'statistics', year, month, months] as const,
};

const transactions = {
  all: (spaceId: string) => [...space(spaceId), 'transactions'] as const,
  list: (spaceId: string, query: TransactionPageQuery) => [...transactions.all(spaceId), 'list', query] as const,
  mutations: (spaceId: string) => [...transactions.all(spaceId), 'mutations'] as const,
};

const imports = {
  all: (spaceId: string) => [...space(spaceId), 'imports'] as const,
  candidates: (spaceId: string, id: string) => [...imports.all(spaceId), 'candidates', id] as const,
  candidatesPage: (spaceId: string, id: string, query: ImportCandidatesQuery) =>
    [...imports.candidates(spaceId, id), query] as const,
  detail: (spaceId: string, id: string) => [...imports.all(spaceId), 'detail', id] as const,
  aiPreview: (spaceId: string, id: string) => [...imports.all(spaceId), 'ai-preview', id] as const,
  list: (spaceId: string, query: ImportsQuery = {}) => [...imports.all(spaceId), 'list', query] as const,
  preview: (spaceId: string, id: string, params: ImportPreviewParams) =>
    [...imports.all(spaceId), 'preview', id, params] as const,
  settings: (spaceId: string) => [...imports.all(spaceId), 'settings'] as const,
  mutations: (spaceId: string, id: string) => [...imports.all(spaceId), 'mutations', id] as const,
};

const categoryRules = {
  all: (spaceId: string) => [...space(spaceId), 'category-rules'] as const,
  list: (spaceId: string, query: ListQuery<CategoryRuleSort> = {}) =>
    [...categoryRules.all(spaceId), 'list', query] as const,
  suggestions: (spaceId: string) => [...categoryRules.all(spaceId), 'suggestions'] as const,
};

const todos = {
  all: (spaceId: string) => [...space(spaceId), 'todos'] as const,
  detail: (spaceId: string, id: string, today: string) => [...todos.all(spaceId), 'detail', id, today] as const,
  due: (spaceId: string, today: string) => [...todos.all(spaceId), 'due', today] as const,
  list: (spaceId: string, query: TodosQuery) => [...todos.all(spaceId), 'list', query] as const,
  mutations: (spaceId: string) => [...todos.all(spaceId), 'mutations'] as const,
  plan: (spaceId: string, query: TodoPlanQuery) => [...todos.all(spaceId), 'plan', query] as const,
};

// The unit catalog is the same for every user and space.
const units = {
  all: ['units'] as const,
  list: () => [...units.all, 'list'] as const,
};

/** Query keys for the API queries and mutations. */
export const queryKeys = {
  dashboard: {
    all: (spaceId: string) => [...space(spaceId), 'dashboard'] as const,
    budgets: (spaceId: string, year: number, month: number) =>
      [...space(spaceId), 'dashboard', 'budgets', year, month] as const,
    finances: (spaceId: string, year: number) => [...space(spaceId), 'dashboard', 'finances', year] as const,
    consumptions: (spaceId: string, year: number) => [...space(spaceId), 'dashboard', 'consumptions', year] as const,
    missingEntries: (spaceId: string) => [...space(spaceId), 'dashboard', 'missing-entries'] as const,
    limits: (spaceId: string, year: number, month: number) =>
      [...space(spaceId), 'dashboard', 'limits', year, month] as const,
  },
  accounts,
  budgets,
  categories,
  categoryRules,
  limits,
  meters,
  consumptions,
  costs,
  space,
  spaces,
  imports,
  resources,
  todos,
  transactions,
  units,
  users,
} as const;
