import { invalidate } from '@kijk/api/cache';
import { queryKeys } from '@kijk/api/query-keys';
import type { QueryClient } from '@tanstack/react-query';
import { keepPreviousData, mutationOptions, queryOptions } from '@tanstack/react-query';

import {
  recordReadings,
  remove,
  exportCsv,
  exportMonth,
  getDetails,
  getImportTemplate,
  getReferences,
  importCsv,
  list,
  getStatistics,
  getYears,
  toConsumptionDay,
  update,
} from './requests';
import type { DeleteConsumptionData, RecordReadingsData, UpdateConsumptionData } from './types';

/** Refreshes everything derived from the recorded entries. */
const invalidateEntries = (client: QueryClient, spaceId: string) =>
  invalidate(
    client,
    queryKeys.dashboard.all(spaceId),
    queryKeys.consumptions.byAll(spaceId),
    queryKeys.consumptions.referencesAll(spaceId),
    queryKeys.consumptions.statsAll(spaceId),
    queryKeys.consumptions.years(spaceId),
    queryKeys.limits.all(spaceId),
    // Costs contain the consumption of their months.
    queryKeys.costs.all(spaceId),
    // The first entry of a resource creates its meter.
    queryKeys.meters.all(spaceId),
  );

/** Downloads one consumption or a selected month's consumptions without changing cached data. */
export const exportMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationFn: (data: { consumptionId: string } | { month: string; year: number }) =>
      'consumptionId' in data ? exportCsv(spaceId, data.consumptionId) : exportMonth(spaceId, data.year, data.month),
  });

/** Downloads the CSV template of the import without changing cached data. */
export const importTemplateMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationFn: () => getImportTemplate(spaceId),
  });

/** Mutation that imports a CSV file; refreshes everything derived from consumptions when rows were saved. */
export const importMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationFn: (file: File) => importCsv(spaceId, file),
    onSuccess: async (data, _variables, _result, { client }) => {
      if (Number(data.importedCount) === 0) {
        return;
      }

      await invalidateEntries(client, spaceId);
    },
  });

/** Query for the years that have consumptions. */
export const yearsQueryOptions = (spaceId: string) =>
  queryOptions({
    queryFn: ({ signal }) => getYears(spaceId, signal),
    queryKey: queryKeys.consumptions.years(spaceId),
  });

/** Query for the consumptions of a year. */
export const listQueryOptions = (spaceId: string, year: number | string) => {
  const y = year.toString();

  return queryOptions({
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => list(spaceId, y, signal),
    queryKey: queryKeys.consumptions.by(spaceId, y),
  });
};

/**
 * Query for what an entry on `date` is compared with, per meter that has entries: the previous reading and the highest
 * amount to expect. `entryId` is the edited entry; the previous day stays visible while another one loads.
 */
export const referencesQueryOptions = (spaceId: string, date: Date, entryId?: string) => {
  const day = toConsumptionDay(date);

  return queryOptions({
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => getReferences(spaceId, day, entryId, signal),
    queryKey: queryKeys.consumptions.references(spaceId, day, entryId),
  });
};

/** Query for a single consumption. */
export const detailsQueryOptions = (spaceId: string, id: string) =>
  queryOptions({
    queryFn: ({ signal }) => getDetails(spaceId, id, signal),
    queryKey: queryKeys.consumptions.detail(spaceId, id),
  });

/** Query for the statistics of a year and month. */
export const statisticsQueryOptions = (spaceId: string, year?: number | string, month?: string) => {
  const y = year ? year.toString() : undefined;
  const m = month ?? undefined;

  return queryOptions({
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => getStatistics(spaceId, y, m, signal),
    queryKey: queryKeys.consumptions.stats(spaceId, y, m),
  });
};

/** Mutation that records the readings of several meters; all or none. */
export const recordReadingsMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationFn: (data: RecordReadingsData) => recordReadings(spaceId, data),
    onSuccess: (_data, _variables, _result, { client }) => invalidateEntries(client, spaceId),
  });

/** Mutation that updates a consumption; caches the updated entry. */
export const updateMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationFn: (data: UpdateConsumptionData) => update(spaceId, data.id, data.consumption),
    onSuccess: async (data, _variables, _result, { client }) => {
      client.setQueryData(queryKeys.consumptions.detail(spaceId, data.entry.id), data.entry);

      await invalidateEntries(client, spaceId);
    },
  });

/** Mutation that deletes a consumption. */
export const deleteMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationFn: (data: DeleteConsumptionData) => remove(spaceId, data.id),
    onSuccess: async (_data, _variables, _result, { client }) => {
      await invalidate(client, queryKeys.dashboard.all(spaceId), queryKeys.consumptions.byAll(spaceId));
      await invalidate(
        client,
        queryKeys.dashboard.all(spaceId),
        queryKeys.consumptions.referencesAll(spaceId),
        queryKeys.consumptions.statsAll(spaceId),
        queryKeys.consumptions.years(spaceId),
        queryKeys.costs.all(spaceId),
        queryKeys.limits.all(spaceId),
      );
    },
  });
