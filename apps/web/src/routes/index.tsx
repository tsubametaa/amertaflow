import { createFileRoute, redirect } from '@tanstack/react-router'

import { getSessionFn } from '#/features/auth'

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const user = await getSessionFn()
    throw redirect({ to: user ? '/engagements' : '/login' })
  },
  component: () => null,
})
