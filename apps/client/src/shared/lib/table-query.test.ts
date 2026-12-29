import { expect, test } from 'vite-plus/test';

import { tablePageSize, tableSearchDefaults, tableSearchSchema, toTableQuery, toTableSort } from './table-query';
import type { TableSort } from './table-query';

const sort: TableSort<'Name' | 'Kind'> = [
  { label: 'Name', value: 'Name' },
  { label: 'Type', value: 'Kind' },
];

test('builds the first page with the default sort and no search', () => {
  expect(toTableQuery(sort)).toEqual({ page: 1, pageSize: tablePageSize, search: undefined, sort: 'Name' });
});

test('maps the URL page, search and sort order', () => {
  expect(toTableQuery(sort, { page: 3, search: 'gas', sort: 'Kind' })).toEqual({
    page: 3,
    pageSize: tablePageSize,
    search: 'gas',
    sort: 'Kind',
  });
});

test('falls back from unsupported sort orders and invalid URL values', () => {
  expect(toTableSort(sort, { sort: 'toString' })).toBe('Name');
  expect(tableSearchSchema.parse({ page: -1, sort: 7, search: 42 })).toEqual({ page: 1, search: '', sort: undefined });
});

test('derives the URL defaults from the initial sort', () => {
  expect(tableSearchDefaults(sort)).toEqual({ page: 1, search: '', sort: 'Name' });
});
