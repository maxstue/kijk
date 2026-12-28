import * as consumptionsApi from '@kijk/api/consumptions/requests';
import type { ConsumptionImportResult } from '@kijk/api/consumptions/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { beforeEach, expect, onTestFinished, test, vi } from 'vite-plus/test';

import { render as renderInSpace } from '@/test/render-space';

import { ConsumptionMoreActions } from './more-actions';

vi.mock('@/shared/hooks/use-space-permission', () => ({
  useSpacePermission: vi.fn<() => boolean>(() => true),
}));

vi.mock('@kijk/api/consumptions/requests', { spy: true });

vi.mock('sonner', { spy: true });

const importCsv = vi.mocked(consumptionsApi.importCsv);
const getImportTemplate = vi.mocked(consumptionsApi.getImportTemplate);
const csv = new File(['Date,Resource,Value\n2026-01-31,Electricity,1000\n'], 'consumptions.csv', { type: 'text/csv' });

async function openDialog() {
  const client = new QueryClient();
  const screen = await renderInSpace(
    <QueryClientProvider client={client}>
      <ConsumptionMoreActions />
    </QueryClientProvider>,
  );
  onTestFinished(async () => {
    await screen.unmount();
    client.clear();
  });
  await screen.getByRole('button', { name: 'More actions' }).click();
  await screen.getByRole('menuitem', { name: 'Import CSV' }).click();
  return screen;
}

beforeEach(() => {
  vi.clearAllMocks();
});

test('imports the selected file and closes with a summary', async () => {
  importCsv.mockResolvedValue({
    importedCount: 3,
    skippedCount: 1,
    errorCount: 0,
    errorSamples: [],
    reachedLimits: [],
  });
  const screen = await openDialog();

  await screen.getByLabelText('CSV file').upload(csv);
  await screen.getByRole('button', { name: 'Import', exact: true }).click();

  await vi.waitFor(() =>
    expect(toast.success).toHaveBeenCalledWith('3 consumptions imported', {
      description: '1 rows already existed and were skipped.',
    }),
  );
  expect(importCsv).toHaveBeenCalledWith('space', csv);
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
});

test('keeps the dialog open with the rejected rows until another file is chosen', async () => {
  const rejected: ConsumptionImportResult = {
    importedCount: 0,
    skippedCount: 0,
    errorCount: 2,
    errorSamples: [{ rowNumber: 3, errors: "Resource 'Water' is not available in this space" }],
    reachedLimits: [],
  };
  importCsv.mockResolvedValue(rejected);
  const screen = await openDialog();

  await screen.getByLabelText('CSV file').upload(csv);
  await screen.getByRole('button', { name: 'Import', exact: true }).click();

  await expect.element(screen.getByText('2 rows could not be imported, so nothing was saved')).toBeVisible();
  await expect.element(screen.getByText("Row 3: Resource 'Water' is not available in this space")).toBeVisible();
  await expect.element(screen.getByText('… and 1 more rows')).toBeVisible();
  expect(toast.success).not.toHaveBeenCalled();

  await screen.getByLabelText('CSV file').upload(new File(['fixed'], 'fixed.csv', { type: 'text/csv' }));
  await expect.element(screen.getByText('2 rows could not be imported, so nothing was saved')).not.toBeInTheDocument();
});

test('groups rows with the same error and keeps the actions in view', async () => {
  const errorSamples = Array.from({ length: 50 }, (_, index) => ({
    rowNumber: index + 2,
    errors: `Resource '${index % 5 === 0 ? 'Strom' : 'Wasser'}' is not available in this space`,
  }));
  importCsv.mockResolvedValue({ importedCount: 0, skippedCount: 0, errorCount: 359, errorSamples, reachedLimits: [] });
  const screen = await openDialog();

  await screen.getByLabelText('CSV file').upload(csv);
  await screen.getByRole('button', { name: 'Import', exact: true }).click();

  await expect
    .element(screen.getByText(/^Rows 2, 7, 12, .*, 47: Resource 'Strom' is not available in this space$/))
    .toBeVisible();
  await expect.element(screen.getByText(/^Rows 3–6, 8–11, .*, 48–51: Resource 'Wasser'/)).toBeVisible();
  await expect.element(screen.getByText('… and 309 more rows')).toBeVisible();
  await expect.element(screen.getByText('Nothing is imported while a row is invalid.')).not.toBeInTheDocument();
  const dialog = screen.getByRole('dialog').element();
  expect(dialog.scrollHeight).toBeLessThanOrEqual(dialog.clientHeight);
});

test('keeps the file selection locked until the running import finishes', async () => {
  const pending = Promise.withResolvers<ConsumptionImportResult>();
  importCsv.mockReturnValueOnce(pending.promise);
  const screen = await openDialog();

  await screen.getByLabelText('CSV file').upload(csv);
  await screen.getByRole('button', { name: 'Import', exact: true }).click();

  await expect.element(screen.getByLabelText('CSV file')).toBeDisabled();
  await expect.element(screen.getByRole('button', { name: 'Importing…' })).toBeDisabled();
  pending.resolve({ importedCount: 1, skippedCount: 0, errorCount: 0, errorSamples: [], reachedLimits: [] });
  await vi.waitFor(() =>
    expect(toast.success).toHaveBeenCalledWith('1 consumptions imported', { description: undefined }),
  );
  expect(importCsv).toHaveBeenCalledTimes(1);
});

test('downloads the template from the API', async () => {
  getImportTemplate.mockResolvedValue({ blob: new Blob(['csv']), fileName: 'consumptions-import-template.csv' });
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:template');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  const screen = await openDialog();

  await screen.getByRole('button', { name: 'Download template' }).click();

  expect(getImportTemplate).toHaveBeenCalledWith('space');
  await vi.waitFor(() => expect(click).toHaveBeenCalledTimes(1));
});
