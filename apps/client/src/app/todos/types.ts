/** The views of the todos page. */
export type TodosView = 'week' | 'list';

/** What the dialogs of the page work on. */
export interface TodoSelection {
  action: 'edit' | 'delete';
  id: string;
  name: string;
}
