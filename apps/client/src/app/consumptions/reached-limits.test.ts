import type { ReachedLimit } from '@kijk/api/consumptions/types';
import { toast } from 'sonner';
import { expect, test, vi } from 'vite-plus/test';

import { notifyReachedLimits } from './reached-limits';

vi.mock('sonner', () => ({ toast: { warning: vi.fn<(title: string, options: { description: string }) => void>() } }));

const createLimit = (name: string): ReachedLimit => ({
  id: name,
  name,
  room: null,
  unit: 'kWh',
  limit: 100,
  actualValue: 120,
  period: 'Year',
  periodStart: '2026-01-01T00:00:00Z',
});

test('sums up several reached limits in one toast', () => {
  notifyReachedLimits([]);
  expect(toast.warning).not.toHaveBeenCalled();

  notifyReachedLimits(['Power', 'Gas', 'Water', 'Car', 'Wood'].map(createLimit));

  expect(toast.warning).toHaveBeenCalledExactlyOnceWith(
    '5 limits reached',
    expect.objectContaining({ description: 'Power in 2026, Gas in 2026, Water in 2026 and 2 more.' }),
  );
});
