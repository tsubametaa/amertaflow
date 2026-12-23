import { createFileRoute, redirect } from '@tanstack/react-router'

import { LoginScreen, getSessionFn } from '#/features/auth'

export const Route = createFileRoute('/login')({
  beforeLoad: async () => {
    const user = await getSessionFn()
    if (user) throw redirect({ to: '/engagements' })
  },
  component: () => <LoginScreen />,
})
