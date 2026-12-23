import { apiClient } from '@kijk/api/client';
import { costsCreate, costsDelete, costsList, costsUpdate } from '@kijk/api/generated/sdk';

import type { CreateCostRequest, UpdateCostData } from './types';

/** Loads the costs of all resources of the space, latest period first. */
export async function list(spaceId: string, signal?: AbortSignal) {
  return costsList({ client: apiClient(), path: { spaceId }, signal });
}

/** Adds the cost of a resource. */
export async function create(spaceId: string, data: CreateCostRequest, signal?: AbortSignal) {
  return costsCreate({ client: apiClient(), path: { spaceId }, body: data, signal });
}

/** Changes period, amount and note of a cost. */
export async function update(spaceId: string, data: UpdateCostData, signal?: AbortSignal) {
  return costsUpdate({ client: apiClient(), body: data.cost, path: { spaceId, id: data.id }, signal });
}

/** Deletes a cost. */
export async function remove(spaceId: string, id: string, signal?: AbortSignal) {
  await costsDelete({ client: apiClient(), path: { spaceId, id }, signal });
}
