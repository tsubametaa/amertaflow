import { Link } from '@tanstack/react-router'
import { Scale } from 'lucide-react'

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '#/components/ui/sidebar'
import type { SessionUser } from '#/features/auth'
import type { EngagementSummary } from '#/features/engagements'
import { LogoutButton } from './LogoutButton'
import { ThemeToggle } from './ThemeToggle'
import { NAV_ITEMS, useActiveNavKey, type NavItem } from './nav'

interface AppSidebarProps {
  user: SessionUser
  engagements: EngagementSummary[]
  engagementId?: string
}

function DisabledItem({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        type="button"
        size="lg"
        disabled
        aria-disabled="true"
        tooltip="Pilih penugasan terlebih dahulu"
        className="min-h-12"
      >
        <Icon className="size-5" aria-hidden="true" />
        <span>{item.label}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function LinkedItem({
  item,
  engagementId,
  active,
}: {
  item: NavItem
  engagementId: string
  active: boolean
}) {
  const Icon = item.icon
  const content = (
    <>
      <Icon className="size-5" aria-hidden="true" />
      <span>{item.label}</span>
    </>
  )
  const className = 'min-h-12'

  if (item.key === 'materiality') {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          asChild
          size="lg"
          isActive={active}
          tooltip={item.label}
          className={className}
        >
          <Link
            to="/engagements/$engagementId/materiality"
            params={{ engagementId }}
            aria-current={active ? 'page' : undefined}
          >
            {content}
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    )
  }

  if (item.key === 'sampling') {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          asChild
          size="lg"
          isActive={active}
          tooltip={item.label}
          className={className}
        >
          <Link
            to="/engagements/$engagementId/sampling"
            params={{ engagementId }}
            aria-current={active ? 'page' : undefined}
          >
            {content}
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    )
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        size="lg"
        isActive={active}
        tooltip={item.label}
        className={className}
      >
        <Link
          to="/engagements/$engagementId/vouching"
          params={{ engagementId }}
          aria-current={active ? 'page' : undefined}
        >
          {content}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

export function AppSidebar({
  user,
  engagements,
  engagementId,
}: AppSidebarProps) {
  const activeKey = useActiveNavKey()
  const activeEngagement = engagementId
    ? engagements.find((item) => item.id === engagementId)
    : undefined

  return (
    <Sidebar
      collapsible="icon"
      variant="inset"
      className="hidden md:flex"
      aria-label="Navigasi samping"
    >
      <SidebarHeader className="gap-2 p-2">
        <div className="flex items-center gap-2 rounded-md bg-sidebar-accent p-2">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Scale className="size-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-sm font-semibold">
              {activeEngagement ? activeEngagement.clientName : 'AmartaFlow'}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {activeEngagement
                ? `Tahun buku ${activeEngagement.fiscalYear}`
                : 'Ruang Audit'}
            </p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Ruang Audit</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-2">
              {NAV_ITEMS.map((item) => {
                const active = activeKey === item.key
                if (item.key === 'engagements') {
                  const Icon = item.icon
                  return (
                    <SidebarMenuItem key={item.key}>
                      <SidebarMenuButton
                        asChild
                        size="lg"
                        isActive={active}
                        tooltip={item.label}
                        className="min-h-12"
                      >
                        <Link
                          to="/engagements"
                          aria-current={active ? 'page' : undefined}
                        >
                          <Icon className="size-5" aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                }
                if (!engagementId) {
                  return <DisabledItem key={item.key} item={item} />
                }
                return (
                  <LinkedItem
                    key={item.key}
                    item={item}
                    engagementId={engagementId}
                    active={active}
                  />
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-2 p-2">
        <div className="min-w-0 px-2 group-data-[collapsible=icon]:hidden">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {user.email}
          </p>
        </div>
        <div className="flex items-center gap-2 group-data-[collapsible=icon]:flex-col">
          <ThemeToggle className="size-12 group-data-[collapsible=icon]:size-12" />
          <LogoutButton
            showLabel
            className="flex-1 justify-start group-data-[collapsible=icon]:w-12 group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
          />
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
