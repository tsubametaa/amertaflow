import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'

import { AppShell } from '#/components/layout/AppShell'
import { getSessionFn } from '#/features/auth'

export const Route = createFileRoute('/engagements')({
  beforeLoad: async () => {
    const user = await getSessionFn()
    if (!user) throw redirect({ to: '/login' })
    return { user }
  },
  component: EngagementsLayout,
})

function EngagementsLayout() {
  const { user } = Route.useRouteContext()
  return (
    <AppShell user={user}>
      <Outlet />
    </AppShell>
  )
}
