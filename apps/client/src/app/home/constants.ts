/** Calendar labels shared by the overview and its annual charts. */
export const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Sections of the dashboard in their display order, all visible by default. */
export const dashboardSections = ['consumptions', 'limits', 'budgets', 'finances'] as const;

/** Sections that stay available when finances are switched off. */
export const consumptionSections = ['consumptions', 'limits'] as const;
