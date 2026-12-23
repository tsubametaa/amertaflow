import { createFileRoute } from '@tanstack/react-router'

import { VouchingScreen } from '#/features/vouching'

export const Route = createFileRoute('/engagements/$engagementId/vouching')({
  component: VouchingPage,
})

function VouchingPage() {
  const { engagementId } = Route.useParams()
  return <VouchingScreen engagementId={engagementId} />
}
