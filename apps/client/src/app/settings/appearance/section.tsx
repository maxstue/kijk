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
            Choose a mode and a theme. System follows the light or dark setting of your device. Your choice is saved in
            this browser only.
          </PageHeaderDescription>
        </PageHeaderContent>
      </PageHeader>
      <ModePicker />
      <ThemePicker />
    </div>
  );
}
