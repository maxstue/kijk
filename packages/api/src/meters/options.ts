import { invalidate } from '@kijk/api/cache';
import { queryKeys } from '@kijk/api/query-keys';
import { mutationOptions, queryOptions } from '@tanstack/react-query';

import { create, getCounts, list, update } from './requests';
import type { CreateMeterRequest, UpdateMeterData } from './types';

/** Query for the meters of all resources of the space, including archived ones. */
export const listQueryOptions = (spaceId: string) =>
  queryOptions({
    queryFn: ({ signal }) => list(spaceId, signal),
    queryKey: queryKeys.meters.all(spaceId),
  });

/** Query for the number of active meters per resource; resources without one are left out. */
export const countsQueryOptions = (spaceId: string) =>
  queryOptions({
    queryFn: ({ signal }) => getCounts(spaceId, signal),
    queryKey: queryKeys.meters.counts(spaceId),
  });

/** Mutation that adds a meter to a resource. */
export const createMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationFn: (data: CreateMeterRequest) => create(spaceId, data),
    onSuccess: (_data, _variables, _result, { client }) => invalidate(client, queryKeys.meters.all(spaceId)),
  });

/** Mutation that renames, moves or archives a meter. */
export const updateMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationFn: (data: UpdateMeterData) => update(spaceId, data),
    // Consumptions show the name and room of their meter, limits can cover a room, and the dashboard shows both.
    onSuccess: (_data, _variables, _result, { client }) =>
      invalidate(
        client,
        queryKeys.meters.all(spaceId),
        queryKeys.consumptions.all(spaceId),
        queryKeys.limits.all(spaceId),
        queryKeys.dashboard.all(spaceId),
      ),
  });
