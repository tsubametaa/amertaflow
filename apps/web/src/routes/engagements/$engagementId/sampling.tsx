import { createFileRoute } from '@tanstack/react-router'

import { SamplingScreen } from '#/features/sampling'

export const Route = createFileRoute('/engagements/$engagementId/sampling')({
  component: SamplingPage,
})

function SamplingPage() {
  const { engagementId } = Route.useParams()
  return <SamplingScreen engagementId={engagementId} />
}
