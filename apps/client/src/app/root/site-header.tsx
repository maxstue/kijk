import { Separator } from '@kijk/ui/components/separator';
import { SidebarTrigger } from '@kijk/ui/components/sidebar';
import { useMatches } from '@tanstack/react-router';

import { HeaderActionsSlot } from '@/shared/components/header-actions';

/** Page header showing the current title; also sets the document title. */
export function SiteHeader() {
  const title =
    useMatches({
      select: (matches) => matches.flatMap((match) => match.meta ?? []).findLast((meta) => meta?.title)?.title,
    }) ?? 'Kijk';

  return (
    <>
      <title>{title === 'Kijk' ? title : `${title} | Kijk`}</title>
      <header className='bg-background sticky inset-x-0 top-0 isolate z-10 flex h-12 shrink-0 items-center gap-2 rounded-t-xl border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12'>
        <div className='flex h-full w-full items-center gap-2 px-4 lg:gap-2 lg:px-6'>
          <SidebarTrigger data-guide='navigation' className='-ml-1' />
          <Separator className='mx-2 data-vertical:h-4 data-vertical:self-center max-sm:mx-1' orientation='vertical' />
          <h1 className='truncate text-base font-medium'>{title}</h1>
          <HeaderActionsSlot />
        </div>
      </header>
    </>
  );
}
