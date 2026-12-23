import { createFileRoute } from '@tanstack/react-router'

import { EngagementsScreen } from '#/features/engagements'

export const Route = createFileRoute('/engagements/')({
  component: () => <EngagementsScreen />,
})
