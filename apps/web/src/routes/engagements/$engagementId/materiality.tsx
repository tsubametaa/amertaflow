import { createFileRoute } from '@tanstack/react-router'

import { MaterialityScreen } from '#/features/materiality'

export const Route = createFileRoute(
  '/engagements/$engagementId/materiality',
)({
  component: MaterialityPage,
})

function MaterialityPage() {
  const { engagementId } = Route.useParams()
  return <MaterialityScreen engagementId={engagementId} />
}
