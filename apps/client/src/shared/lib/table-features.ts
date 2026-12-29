import { tableFeatures } from '@tanstack/react-table';

/** Features of the shared `DataTable`: none, because the API searches, sorts and pages the rows. */
export const dataTableFeatures = tableFeatures({});

/** Feature set type of {@link dataTableFeatures}; use it for column definitions of `DataTable`. */
export type DataTableFeatures = typeof dataTableFeatures;
