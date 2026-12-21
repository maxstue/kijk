import { useThemeStore, useThemeStoreActions } from '@kijk/core/stores/theme-store';
import { Button } from '@kijk/ui/components/button';
import { Label } from '@kijk/ui/components/label';
import { cn } from 'cn';
import { MoonIcon, SunIcon, SunMoonIcon } from 'lucide-react';

import { PageHeader, PageHeaderContent, PageHeaderTitle, PageHeaderDescription } from '@/shared/components/page-header';

import { ThemePicker } from './theme-picker';

/** Settings section to choose the theme mode. */
export function AppearanceSection() {
  const { mode } = useThemeStore();
  const { setMode } = useThemeStoreActions();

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
      <div className='flex flex-col gap-6'>
        <div className='flex flex-1 flex-col space-y-4 md:space-y-6'>
          <div className='space-y-1.5'>
            <Label className='text-xs'>Mode</Label>
            <div className='grid grid-cols-3 gap-2'>
              <Button
                className={cn('py-8', mode === 'light' && 'border-primary border-2')}
                variant='outline'
                onClick={() => setMode('light')}
              >
                <SunIcon className='size-6 -translate-x-1' />
                Light
              </Button>
              <Button
                className={cn('py-8', mode === 'dark' && 'border-primary border-2')}
                variant='outline'
                onClick={() => setMode('dark')}
              >
                <MoonIcon className='size-6 -translate-x-1' />
                Dark
              </Button>
              <Button
                className={cn('py-8', mode === 'system' && 'border-primary border-2')}
                variant='outline'
                onClick={() => setMode('system')}
              >
                <SunMoonIcon className='size-6 -translate-x-1' />
                System
              </Button>
            </div>
          </div>
          <ThemePicker />
        </div>
      </div>
    </div>
  );
}
