import { toast } from 'sonner';
import { expect, test, vi } from 'vite-plus/test';
import { render } from 'vitest-browser-react';

import { useWarningToasts, type WarningToast } from './use-warning-toasts';

vi.mock('sonner', () => ({
  toast: {
    warning: vi.fn<(title: string, options: { id: string; description: string }) => void>(),
    dismiss: vi.fn<(id: string) => void>(),
  },
}));

interface Props {
  warnings: WarningToast[];
}

function Warnings({ warnings }: Props) {
  useWarningToasts(warnings);
  return null;
}

const warning: WarningToast = {
  id: 'water-limit',
  active: true,
  title: 'Water limit exceeded',
  description: 'Consumption is above the limit.',
};

const inactive: WarningToast = { ...warning, active: false };

test('stays quiet about warnings that are already active at first', async () => {
  const screen = await render(<Warnings warnings={[]} />);
  try {
    await screen.rerender(<Warnings warnings={[warning]} />);
    await screen.rerender(<Warnings warnings={[{ ...warning, description: 'Consumption increased further.' }]} />);
    expect(toast.warning).not.toHaveBeenCalled();
  } finally {
    await screen.unmount();
  }
});

test('shows a warning once when it becomes active', async () => {
  const screen = await render(<Warnings warnings={[inactive]} />);
  try {
    await screen.rerender(<Warnings warnings={[warning]} />);
    await screen.rerender(<Warnings warnings={[{ ...warning }]} />);
    expect(toast.warning).toHaveBeenCalledExactlyOnceWith(
      warning.title,
      expect.objectContaining({ id: warning.id, description: warning.description }),
    );
  } finally {
    await screen.unmount();
  }
});

test.each(['resolved', 'removed'] as const)('dismisses a warning when it is %s', async (change) => {
  const screen = await render(<Warnings warnings={[warning]} />);
  try {
    await screen.rerender(<Warnings warnings={change === 'removed' ? [] : [inactive]} />);
    expect(toast.dismiss).toHaveBeenCalledWith(warning.id);
  } finally {
    await screen.unmount();
  }
});
