import { useRouterState } from '@tanstack/react-router'
import {
  FileCheck2,
  FolderOpen,
  Scale,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react'

export type NavKey = 'engagements' | 'materiality' | 'sampling' | 'vouching'

export interface NavItem {
  key: NavKey
  label: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'engagements', label: 'Penugasan', icon: FolderOpen },
  { key: 'materiality', label: 'Materialitas', icon: Scale },
  { key: 'sampling', label: 'Sampling', icon: SlidersHorizontal },
  { key: 'vouching', label: 'Vouching', icon: FileCheck2 },
]

export const PAGE_TITLES: Record<NavKey, string> = {
  engagements: 'Penugasan',
  materiality: 'Materialitas SA 320',
  sampling: 'Sampling SA 315/530',
  vouching: 'Vouching dan KKA SA 500/230',
}

function getActiveNavKey(pathname: string): NavKey {
  if (pathname.includes('/materiality')) return 'materiality'
  if (pathname.includes('/sampling')) return 'sampling'
  if (pathname.includes('/vouching')) return 'vouching'
  return 'engagements'
}

export function useActiveNavKey(): NavKey {
  return useRouterState({
    select: (state) => getActiveNavKey(state.location.pathname),
  })
}
