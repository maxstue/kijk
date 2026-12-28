import { QueryClient } from '@tanstack/react-query';
import { expect, test, vi } from 'vite-plus/test';

import { queryKeys } from '../query-keys';
import {
  recordReadingsMutationOptions,
  deleteMutationOptions,
  importMutationOptions,
  updateMutationOptions,
} from './options';
import { importCsv, recordReadings, remove, update } from './requests';
import type { Consumption } from './types';

vi.mock('./requests', { spy: true });

test('editing a reading refreshes statistics for both its old and new month', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const oldMonth = queryKeys.consumptions.stats('space', '2026', 'September');
  const newMonth = queryKeys.consumptions.stats('space', '2026', 'October');
  for (const key of [oldMonth, newMonth, queryKeys.limits.list('space'), queryKeys.consumptions.years('space')]) {
    client.setQueryData(key, []);
  }
  client.setQueryData(queryKeys.consumptions.stats('other', '2026', 'October'), []);
  const updated = { id: 'reading', value: 200 } as unknown as Consumption;
  vi.mocked(update).mockResolvedValue({ entry: updated, reachedLimits: [] });

  await client
    .getMutationCache()
    .build(client, updateMutationOptions('space'))
    .execute({
      id: 'reading',
      consumption: { date: new Date(2026, 9, 1), value: 200 },
    });

  expect(client.getQueryState(oldMonth)?.isInvalidated).toBe(true);
  expect(client.getQueryState(newMonth)?.isInvalidated).toBe(true);
  expect(client.getQueryState(queryKeys.limits.list('space'))?.isInvalidated).toBe(true);
  expect(client.getQueryState(queryKeys.consumptions.years('space'))?.isInvalidated).toBe(true);
  expect(client.getQueryData(queryKeys.consumptions.detail('space', 'reading'))).toEqual(updated);
  expect(client.getQueryState(queryKeys.consumptions.stats('other', '2026', 'October'))?.isInvalidated).toBe(false);
  expect(client.getQueryState(queryKeys.consumptions.detail('other', 'reading'))).toBeUndefined();
  client.clear();
});

test('adding the first reading of a year refreshes years only in its space', async () => {
  const client = new QueryClient();
  client.setQueryData(queryKeys.consumptions.years('space'), [2026]);
  client.setQueryData(queryKeys.consumptions.years('other'), [2026]);
  vi.mocked(recordReadings).mockResolvedValue({ entries: [], reachedLimits: [] });
  await client
    .getMutationCache()
    .build(client, recordReadingsMutationOptions('space'))
    .execute({ date: new Date(2027, 0, 1), readings: [] });
  expect(client.getQueryState(queryKeys.consumptions.years('space'))?.isInvalidated).toBe(true);
  expect(client.getQueryState(queryKeys.consumptions.years('other'))?.isInvalidated).toBe(false);
  client.clear();
});

test('deleting the last reading of a year refreshes the available years and references', async () => {
  const client = new QueryClient();
  const references = queryKeys.consumptions.references('space', '2026-12-31');
  client.setQueryData(references, []);
  client.setQueryData(queryKeys.consumptions.years('space'), [2026]);
  vi.mocked(remove).mockResolvedValue();
  await client.getMutationCache().build(client, deleteMutationOptions('space')).execute({ id: 'last' });
  expect(client.getQueryState(references)?.isInvalidated).toBe(true);
  expect(client.getQueryState(queryKeys.consumptions.years('space'))?.isInvalidated).toBe(true);
  client.clear();
});

test('an import refreshes consumption data of its space only when rows were saved', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const keys = [
    queryKeys.consumptions.by('space', '2026'),
    queryKeys.consumptions.stats('space', '2026', 'January'),
    queryKeys.consumptions.years('space'),
    queryKeys.costs.all('space'),
    queryKeys.limits.list('space'),
  ];
  for (const key of [...keys, queryKeys.consumptions.years('other')]) {
    client.setQueryData(key, []);
  }
  const file = new File(['Date,Resource,Value'], 'consumptions.csv');

  vi.mocked(importCsv).mockResolvedValue({
    importedCount: 0,
    skippedCount: 0,
    errorCount: 1,
    errorSamples: [],
    reachedLimits: [],
  });
  await client.getMutationCache().build(client, importMutationOptions('space')).execute(file);
  expect(keys.some((key) => client.getQueryState(key)?.isInvalidated)).toBe(false);

  vi.mocked(importCsv).mockResolvedValue({
    importedCount: 2,
    skippedCount: 1,
    errorCount: 0,
    errorSamples: [],
    reachedLimits: [],
  });
  await client.getMutationCache().build(client, importMutationOptions('space')).execute(file);
  expect(keys.every((key) => client.getQueryState(key)?.isInvalidated)).toBe(true);
  expect(client.getQueryState(queryKeys.consumptions.years('other'))?.isInvalidated).toBe(false);
  client.clear();
});

test('recording several readings refreshes the previous readings and meters', async () => {
  const client = new QueryClient();
  const keys = [
    queryKeys.consumptions.references('space', '2026-12-31'),
    queryKeys.meters.all('space'),
    queryKeys.dashboard.all('space'),
  ];
  for (const key of keys) {
    client.setQueryData(key, []);
  }
  vi.mocked(recordReadings).mockResolvedValue({ entries: [], reachedLimits: [] });
  await client
    .getMutationCache()
    .build(client, recordReadingsMutationOptions('space'))
    .execute({ date: new Date(2027, 0, 1), readings: [{ resourceId: 'resource', value: 1 }] });
  expect(keys.every((key) => client.getQueryState(key)?.isInvalidated)).toBe(true);
  client.clear();
});
