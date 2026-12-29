import {
  HousePlugIcon,
  LandmarkIcon,
  LayoutDashboardIcon,
  ListTodoIcon,
  PiggyBankIcon,
  ReceiptTextIcon,
  TagsIcon,
  TriangleAlertIcon,
  UploadIcon,
} from 'lucide-react';

interface MainNavItem {
  title: string;
  url: string;
  icon: typeof HousePlugIcon;
}

interface MainNavGroup {
  label: string;
  items: MainNavItem[];
}

/** Groups of the main navigation: general pages, the household, resource tracking and finances. */
export const mainNavGroups = [
  {
    label: 'Overview',
    items: [{ icon: LayoutDashboardIcon, title: 'Home', url: '/$spaceId' }],
  },
  {
    label: 'Household',
    items: [{ icon: ListTodoIcon, title: 'Todos', url: '/$spaceId/todos' }],
  },
  {
    label: 'Consumption',
    items: [
      { icon: HousePlugIcon, title: 'Consumptions', url: '/$spaceId/consumptions' },
      { icon: TriangleAlertIcon, title: 'Limits', url: '/$spaceId/consumptions/limits' },
      { icon: HousePlugIcon, title: 'Resources', url: '/$spaceId/consumptions/resources' },
    ],
  },
  {
    label: 'Finances',
    items: [
      { icon: PiggyBankIcon, title: 'Budgets', url: '/$spaceId/finances/budgets' },
      { icon: ReceiptTextIcon, title: 'Transactions', url: '/$spaceId/finances/transactions' },
      { icon: LandmarkIcon, title: 'Accounts', url: '/$spaceId/finances/accounts' },
      { icon: TagsIcon, title: 'Categories', url: '/$spaceId/finances/categories' },
      { icon: UploadIcon, title: 'Imports', url: '/$spaceId/finances/imports' },
    ],
  },
] satisfies MainNavGroup[];
