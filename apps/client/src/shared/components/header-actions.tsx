import { createContext, use, useState } from 'react';
import type { PropsWithChildren } from 'react';

interface HeaderActionsContextValue {
  slot: HTMLElement | null;
  setSlot: (slot: HTMLElement | null) => void;
}

const HeaderActionsContext = createContext<HeaderActionsContextValue | null>(null);

interface HeaderActionsProviderProps extends Required<PropsWithChildren> {}

/** Connects the app header with the page below it, whose actions are shown in the header. */
export function HeaderActionsProvider({ children }: HeaderActionsProviderProps) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return <HeaderActionsContext value={{ slot, setSlot }}>{children}</HeaderActionsContext>;
}

/** The place in the app header for the actions of the shown page. */
export function HeaderActionsSlot() {
  return <div ref={use(HeaderActionsContext)?.setSlot} className='ml-auto flex shrink-0 items-center' />;
}

/** The place for the actions in the app header: `null` until the header is mounted, `undefined` without a header. */
export function useHeaderActionsSlot() {
  return use(HeaderActionsContext)?.slot;
}
