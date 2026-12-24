import type * as Api from '@kijk/api/generated/types';

/** What the space paid for a resource in one or more whole months. */
export type Cost = Api.CostResponse;
/** Payload for adding a cost. */
export type CreateCostRequest = Api.CreateCostRequest;

/** Variables of the update-cost mutation. */
export interface UpdateCostData {
  id: string;
  cost: Api.UpdateCostRequest;
}
