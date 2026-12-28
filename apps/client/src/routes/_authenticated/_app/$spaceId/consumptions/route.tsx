import { Outlet, createFileRoute } from '@tanstack/react-router';

import { LimitWarnings } from '@/app/limits/warnings';

/** `/consumptions`: the whole consumption area; warns about limits that are reached by an entry on any of its pages. */
export const Route = createFileRoute('/_authenticated/_app/$spaceId/consumptions')({
  component: ConsumptionsLayout,
});

function ConsumptionsLayout() {
  return (
    <>
      <LimitWarnings />
      <Outlet />
    </>
  );
}
