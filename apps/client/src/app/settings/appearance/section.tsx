import { PageHeader, PageHeaderContent, PageHeaderTitle, PageHeaderDescription } from '@/shared/components/page-header';

import { ModePicker } from './mode-picker';
import { ThemePicker } from './theme-picker';

/** Settings section to choose the theme mode and the color theme. */
export function AppearanceSection() {
  return (
    <div className='@container space-y-8'>
      <PageHeader>
        <PageHeaderContent>
          <PageHeaderTitle>Appearance</PageHeaderTitle>
          <PageHeaderDescription>Your choice is saved in this browser only.</PageHeaderDescription>
        </PageHeaderContent>
      </PageHeader>
      <ModePicker />
      <ThemePicker />
    </div>
  );
}
