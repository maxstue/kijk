import { expect, test } from 'vite-plus/test';

import type { Consumption } from '@/shared/types/domain';

import { createUpdateSchema } from './schemas';

const meterId = '22222222-2222-4222-8222-222222222222';
const saved = entry('11111111-1111-4111-8111-111111111111', '2026-01-31', 700);
const schema = createUpdateSchema(saved, [entry('newer', '2026-02-28', 900), saved, entry('older', '2025-12-31', 500)]);
const values = {
  id: saved.id,
  resourceId: '11111111-1111-4111-8111-111111111112',
  meterId,
  valueType: 'Absolute',
  date: new Date(2026, 0, 31),
};

test.each([500, 500.5])('accepts readings from the previous one on: %s', (value) => {
  expect(schema.safeParse({ ...values, value }).success).toBe(true);
});

test('rejects negative values and readings below the previous one', () => {
  expect(schema.safeParse({ ...values, value: -1, valueType: 'Relative' }).success).toBe(false);
  expect(schema.safeParse({ ...values, value: 499 }).error?.issues).toMatchObject([
    { message: 'Must be at least 500, the last reading', path: ['value'] },
  ]);
});

test('does not compare amounts, new meters and entries before the first reading', () => {
  expect(schema.safeParse({ ...values, value: 0, valueType: 'Relative' }).success).toBe(true);
  expect(schema.safeParse({ ...values, value: 0, startsNewMeterSegment: true }).success).toBe(true);
  expect(schema.safeParse({ ...values, value: 0, date: new Date(2025, 10, 30) }).success).toBe(true);
});

function entry(id: string, date: string, calculatedMeterReading: number) {
  return { calculatedMeterReading, date: `${date}T00:00:00Z`, id, meter: { id: meterId } } as Consumption;
}
