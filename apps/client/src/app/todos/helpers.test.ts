import { expect, test } from 'vite-plus/test';

import { formatRepeat, getWeek } from '@/app/todos/helpers';

test('weeks start on Monday and cross years', () => {
  const week = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'];
  expect(getWeek('2026-12-28')).toEqual(week);
  expect(getWeek('2027-01-03')).toEqual(week);
});

test('describes repetitions', () => {
  expect(formatRepeat(null)).toBe('Once');
  expect(formatRepeat({ interval: 1, unit: 'Month' })).toBe('Every month');
  expect(formatRepeat({ interval: 2, unit: 'Week' })).toBe('Every 2 weeks');
});
