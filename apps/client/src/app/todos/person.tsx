import type { TodoPerson } from '@kijk/api/todos/types';
import { Avatar, AvatarFallback, AvatarImage } from '@kijk/ui/components/avatar';

interface PersonAvatarProps {
  image?: string | null;
  name: string;
}

/** Small picture of a member, or the first letter of their name. */
export function PersonAvatar({ image, name }: PersonAvatarProps) {
  return (
    <Avatar aria-hidden size='sm'>
      <AvatarImage alt='' src={image ?? undefined} />
      <AvatarFallback>{name.charAt(0).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}

interface PersonProps {
  person: TodoPerson;
}

/** A member with their picture. */
export function Person({ person }: PersonProps) {
  return (
    <span className='flex min-w-0 items-center gap-1.5'>
      <PersonAvatar image={person.image} name={person.name} />
      <span className='truncate'>{person.name}</span>
    </span>
  );
}
