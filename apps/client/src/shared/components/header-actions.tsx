import { createContext, use, useState } from 'react';
import type { PropsWithChildren } from 'react';

interface HeaderActionsContextValue {
  slot: HTMLElement | null;
  setSlot: (slot: HTMLElement | null) => void;
}

const HeaderActionsContext = createContext<HeaderActionsContextValue>({ slot: null, setSlot: () => {} });

/** Connects the app header with the page below it, whose actions move into the header on phones. */
export function HeaderActionsProvider({ children }: Required<PropsWithChildren>) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return <HeaderActionsContext value={{ slot, setSlot }}>{children}</HeaderActionsContext>;
}

/** The place in the app header for the actions of the shown page. */
export function HeaderActionsSlot() {
  const { setSlot } = use(HeaderActionsContext);
  return <div ref={setSlot} className='ml-auto flex shrink-0 items-center' />;
}

/** The place for the actions in the app header; `null` without an app header. */
export function useHeaderActionsSlot() {
  return use(HeaderActionsContext).slot;
}
