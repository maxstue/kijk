import { apiClient } from '@kijk/api/client';
import { metersCounts, metersCreate, metersList, metersUpdate } from '@kijk/api/generated/sdk';

import type { CreateMeterRequest, UpdateMeterData } from './types';

/** Loads the meters of all resources of the space, including archived ones. */
export async function list(spaceId: string, signal?: AbortSignal) {
  return metersList({ client: apiClient(), path: { spaceId }, signal });
}

/** Loads the number of active meters per resource; resources without one are left out. */
export async function getCounts(spaceId: string, signal?: AbortSignal) {
  return metersCounts({ client: apiClient(), path: { spaceId }, signal });
}

/** Adds a meter to a resource. */
export async function create(spaceId: string, data: CreateMeterRequest, signal?: AbortSignal) {
  return metersCreate({ client: apiClient(), path: { spaceId }, body: data, signal });
}

/** Renames, moves or archives a meter. */
export async function update(spaceId: string, data: UpdateMeterData, signal?: AbortSignal) {
  return metersUpdate({ client: apiClient(), path: { spaceId, id: data.id }, body: data.meter, signal });
}
