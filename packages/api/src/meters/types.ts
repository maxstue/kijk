import type * as Api from '@kijk/api/generated/types';

/** A meter that measures one resource of the space. */
export type Meter = Api.MeterResponse;
/** Payload for adding a meter to a resource. */
export type CreateMeterRequest = Api.CreateMeterRequest;

/** Variables of the update-meter mutation. */
export interface UpdateMeterData {
  id: string;
  meter: Api.UpdateMeterRequest;
}
