import { Link, useParams } from '@tanstack/react-router'

import { cn } from '#/lib/utils'
import { NAV_ITEMS, useActiveNavKey, type NavItem } from './nav'

const itemClassName =
  'flex min-h-12 min-w-0 flex-col items-center justify-center gap-2 rounded-md px-2 py-2 text-xs leading-4 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

function itemContent(item: NavItem) {
  const Icon = item.icon
  return (
    <>
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <span className="max-w-full truncate">{item.label}</span>
    </>
  )
}

export function MobileBottomNav() {
  const activeKey = useActiveNavKey()
  const params = useParams({ strict: false }) as { engagementId?: string }
  const engagementId = params.engagementId

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid grid-cols-4 gap-2 py-2 ps-[max(0.5rem,env(safe-area-inset-left))] pe-[max(0.5rem,env(safe-area-inset-right))]">
        {NAV_ITEMS.map((item) => {
          const active = activeKey === item.key
          const activeClasses = active
            ? 'bg-primary/30 text-foreground'
            : 'text-muted-foreground'

          if (item.key === 'engagements') {
            return (
              <Link
                key={item.key}
                to="/engagements"
                aria-current={active ? 'page' : undefined}
                className={cn(itemClassName, activeClasses)}
              >
                {itemContent(item)}
              </Link>
            )
          }

          if (!engagementId) {
            return (
              <span
                key={item.key}
                aria-disabled="true"
                className={cn(
                  itemClassName,
                  'cursor-not-allowed text-muted-foreground opacity-50',
                )}
              >
                {itemContent(item)}
              </span>
            )
          }

          if (item.key === 'materiality') {
            return (
              <Link
                key={item.key}
                to="/engagements/$engagementId/materiality"
                params={{ engagementId }}
                aria-current={active ? 'page' : undefined}
                className={cn(itemClassName, activeClasses)}
              >
                {itemContent(item)}
              </Link>
            )
          }

          if (item.key === 'sampling') {
            return (
              <Link
                key={item.key}
                to="/engagements/$engagementId/sampling"
                params={{ engagementId }}
                aria-current={active ? 'page' : undefined}
                className={cn(itemClassName, activeClasses)}
              >
                {itemContent(item)}
              </Link>
            )
          }

          return (
            <Link
              key={item.key}
              to="/engagements/$engagementId/vouching"
              params={{ engagementId }}
              aria-current={active ? 'page' : undefined}
              className={cn(itemClassName, activeClasses)}
            >
              {itemContent(item)}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
