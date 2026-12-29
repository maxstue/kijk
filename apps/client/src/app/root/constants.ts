import {
  ChartAreaIcon,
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
  isActive: boolean;
}

interface MainNavGroup {
  label: string;
  items: MainNavItem[];
}

/** Groups of the main navigation: general pages, the household, resource tracking and finances. */
export const mainNavGroups = [
  {
    label: 'Overview',
    items: [
      { icon: LayoutDashboardIcon, isActive: true, title: 'Home', url: '/$spaceId' },
      { icon: ChartAreaIcon, isActive: false, title: 'Analytics', url: '/analytics' },
    ],
  },
  {
    label: 'Household',
    items: [{ icon: ListTodoIcon, isActive: true, title: 'Todos', url: '/$spaceId/todos' }],
  },
  {
    label: 'Consumption',
    items: [
      { icon: HousePlugIcon, isActive: true, title: 'Consumptions', url: '/$spaceId/consumptions' },
      { icon: TriangleAlertIcon, isActive: true, title: 'Limits', url: '/$spaceId/consumptions/limits' },
      { icon: HousePlugIcon, isActive: true, title: 'Resources', url: '/$spaceId/consumptions/resources' },
    ],
  },
  {
    label: 'Finances',
    items: [
      { icon: PiggyBankIcon, isActive: true, title: 'Budgets', url: '/$spaceId/finances/budgets' },
      { icon: ReceiptTextIcon, isActive: true, title: 'Transactions', url: '/$spaceId/finances/transactions' },
      { icon: LandmarkIcon, isActive: true, title: 'Accounts', url: '/$spaceId/finances/accounts' },
      { icon: TagsIcon, isActive: true, title: 'Categories', url: '/$spaceId/finances/categories' },
      { icon: UploadIcon, isActive: true, title: 'Imports', url: '/$spaceId/finances/imports' },
    ],
  },
] satisfies MainNavGroup[];
