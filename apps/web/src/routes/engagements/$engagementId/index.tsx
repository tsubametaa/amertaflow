import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/engagements/$engagementId/')({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: '/engagements/$engagementId/materiality',
      params: { engagementId: params.engagementId },
    })
  },
  component: () => null,
})
