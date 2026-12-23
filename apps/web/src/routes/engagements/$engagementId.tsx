import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'

import { getEngagementFn } from '#/features/engagements'

export const Route = createFileRoute('/engagements/$engagementId')({
  beforeLoad: async ({ params }) => {
    const engagement = await getEngagementFn({
      data: { engagementId: params.engagementId },
    })
    if (!engagement) throw redirect({ to: '/engagements' })
    return { engagement }
  },
  component: EngagementLayout,
})

function EngagementLayout() {
  return <Outlet />
}
