import * as usersOptions from '@kijk/api/users/options';
import { Button } from '@kijk/ui/components/button';
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from '@kijk/ui/components/popover';
import { useSidebar } from '@kijk/ui/components/sidebar';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { InboxIcon } from 'lucide-react';
import { useState } from 'react';

import { membershipPrivacyNote } from './constants';
import { InboxInvitations } from './invitations';

export function InboxPopover() {
  const { data: count = 0 } = useQuery({
    ...usersOptions.invitationsQueryOptions(),
    select: (invitations) => invitations.length,
  });
  const [open, setOpen] = useState(false);
  const { setOpenMobile } = useSidebar();
  const navigate = useNavigate();
  const label = count === 1 ? '1 pending invitation' : `${count} pending invitations`;

  function close() {
    setOpen(false);
    setOpenMobile(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button variant='ghost' size='icon' className='data-open:bg-accent relative size-9 shrink-0' />}
        aria-label={count ? `Inbox, ${label}` : 'Inbox'}
        title='Inbox'
      >
        <InboxIcon />
        {count > 0 && (
          <span
            aria-hidden
            className='bg-destructive absolute -top-0.5 -right-0.5 min-w-4 rounded-full px-1 text-[10px] leading-4 font-semibold text-white'
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align='end'
        className='max-h-(--available-height) w-96 max-w-[calc(100vw-2rem)] gap-3 overflow-y-auto'
      >
        <div className='flex items-center justify-between'>
          <PopoverTitle>Inbox</PopoverTitle>
          <Link className='text-sm underline underline-offset-4' to='/inbox' onClick={close}>
            View all
          </Link>
        </div>
        {count > 0 && <PopoverDescription>{membershipPrivacyNote}</PopoverDescription>}
        <InboxInvitations
          compact
          onJoined={(spaceId) => {
            close();
            void navigate({ params: { spaceId }, to: '/$spaceId' });
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
