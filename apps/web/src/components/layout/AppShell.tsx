import * as React from 'react'
import { useParams } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'

import { listEngagementsFn } from '#/features/engagements'
import type { EngagementSummary } from '#/features/engagements'
import type { SessionUser } from '#/features/auth'
import { useAsyncData } from '#/hooks/use-async'
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '#/components/ui/sidebar'
import { AppSidebar } from './AppSidebar'
import { LogoutButton } from './LogoutButton'
import { MobileBottomNav } from './MobileBottomNav'
import { ThemeToggle } from './ThemeToggle'
import { PAGE_TITLES, useActiveNavKey } from './nav'

export function AppShell({
  user,
  children,
}: {
  user: SessionUser
  children: React.ReactNode
}) {
  const activeKey = useActiveNavKey()
  const params = useParams({ strict: false }) as { engagementId?: string }
  const engagementId = params.engagementId
  const fetchList = useServerFn(listEngagementsFn)
  const loader = React.useCallback(() => fetchList(), [fetchList])
  const { data } = useAsyncData<EngagementSummary[]>(loader)
  const engagements = data ?? []
  const activeEngagement = engagementId
    ? engagements.find((item) => item.id === engagementId)
    : undefined
  const title = PAGE_TITLES[activeKey]

  return (
    <SidebarProvider defaultOpen>
      <AppSidebar
        user={user}
        engagements={engagements}
        engagementId={engagementId}
      />
      <SidebarInset className="min-w-0 pt-[env(safe-area-inset-top)]">
        <header className="hidden h-16 items-center gap-2 border-b bg-background px-4 md:flex md:px-6">
          <SidebarTrigger className="hidden size-12 md:inline-flex" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold">{title}</p>
            {activeEngagement ? (
              <p className="truncate text-xs text-muted-foreground">
                {activeEngagement.clientName} - Tahun buku{' '}
                {activeEngagement.fiscalYear}
              </p>
            ) : null}
          </div>
        </header>

        <header className="flex h-16 items-center justify-between gap-2 border-b bg-card px-4 md:hidden">
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold">{title}</p>
            {activeEngagement ? (
              <p className="truncate text-xs text-muted-foreground">
                {activeEngagement.clientName} - TA{' '}
                {activeEngagement.fiscalYear}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LogoutButton />
          </div>
        </header>

        <div className="flex-1 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-6">
          <div className="mx-auto w-full max-w-6xl min-w-0 space-y-6 p-4 md:p-6">
            {children}
          </div>
        </div>
      </SidebarInset>
      <MobileBottomNav />
    </SidebarProvider>
  )
}
