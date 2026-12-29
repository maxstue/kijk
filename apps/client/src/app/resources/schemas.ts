import { z } from 'zod';

/** Validation of the form for a new resource. */
export const createResourceSchema = z.object({
  color: z.string().regex(/^#[\da-f]{6}$/i, {
    message: 'Color must be a valid six-digit hex color',
  }),
  icon: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'Icon must be valid' })
    .max(50),
  name: z.string().trim().min(2, { message: 'Name must be at least 2 characters' }).max(30, {
    message: 'Name must be at most 30 characters',
  }),
  unitId: z.uuid({ error: 'Unit must be selected' }),
});

/** Validation of the form for an existing resource. */
export const updateResourceSchema = z.object({
  color: z.string().regex(/^#[\da-f]{6}$/i, {
    message: 'Color must be a valid six-digit hex color',
  }),
  icon: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'Icon must be valid' })
    .max(50),
  name: z.string().trim().min(2, { message: 'Name must be at least 2 characters' }).max(30, {
    message: 'Name must be at most 30 characters',
  }),
  unitId: z.uuid({ error: 'Unit must be selected' }),
});

/** Values of the form for a new resource. */
export type CreateResourceValues = z.infer<typeof createResourceSchema>;
/** Values of the form for an existing resource. */
export type UpdateResourceValues = z.infer<typeof updateResourceSchema>;
/** Values the fields of both forms work with. */
export type ResourceFormValues = CreateResourceValues | UpdateResourceValues;

/** Validation of the form for a new meter. */
export const createMeterSchema = z.object({
  name: z.string().trim().min(1, { message: 'Name is required' }).max(50),
  room: z.string().trim().max(50),
});

/** Validation of the form for an existing meter. */
export const updateMeterSchema = z.object({
  name: z.string().trim().min(1, { message: 'Name is required' }).max(50),
  room: z.string().trim().max(50),
});

/** Values of the form for a new meter. */
export type CreateMeterValues = z.infer<typeof createMeterSchema>;
/** Values of the form for an existing meter. */
export type UpdateMeterValues = z.infer<typeof updateMeterSchema>;
/** Values the fields of both forms work with. */
export type MeterFormValues = CreateMeterValues | UpdateMeterValues;
