import { PageHeader, PageHeaderContent, PageHeaderTitle, PageHeaderDescription } from '@/shared/components/page-header';

import { ModePicker } from './mode-picker';
import { ThemePicker } from './theme-picker';

/** Settings section to choose the theme mode and the color theme. */
export function AppearanceSection() {
  return (
    <div className='space-y-6'>
      <PageHeader>
        <PageHeaderContent>
          <PageHeaderTitle>Appearance</PageHeaderTitle>
          <PageHeaderDescription>
            {'Customize the appearance of the app. Pick a theme and switch between light and dark automatically.'}
          </PageHeaderDescription>
        </PageHeaderContent>
      </PageHeader>
      <ModePicker />
      <ThemePicker />
    </div>
  );
}
