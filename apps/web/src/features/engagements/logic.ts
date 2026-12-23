import * as React from 'react'
import { useServerFn } from '@tanstack/react-start'
import { toast } from 'sonner'

import { useAsyncData } from '#/hooks/use-async'
import { errorMessage } from '#/lib/format'
import { createEngagementFn, listEngagementsFn } from './functions'
import type { CreateEngagementInput, EngagementSummary } from './types'

export function useEngagements() {
  const fetchList = useServerFn(listEngagementsFn)
  const createRequest = useServerFn(createEngagementFn)
  const loader = React.useCallback(() => fetchList(), [fetchList])
  const { reload, ...asyncState } = useAsyncData<EngagementSummary[]>(
    loader,
    'Gagal memuat daftar penugasan.',
  )
  const [createOpen, setCreateOpen] = React.useState(false)
  const [creating, setCreating] = React.useState(false)
  const [createError, setCreateError] = React.useState<string | null>(null)

  const openCreate = React.useCallback(() => {
    setCreateError(null)
    setCreateOpen(true)
  }, [])

  const create = React.useCallback(
    async (input: CreateEngagementInput): Promise<boolean> => {
      setCreating(true)
      setCreateError(null)
      try {
        const created = await createRequest({ data: input })
        toast.success(`Penugasan ${created.clientName} berhasil dibuat.`)
        setCreateOpen(false)
        reload()
        return true
      } catch (err) {
        setCreateError(errorMessage(err, 'Gagal membuat penugasan.'))
        return false
      } finally {
        setCreating(false)
      }
    },
    [createRequest, reload],
  )

  return {
    ...asyncState,
    reload,
    createOpen,
    setCreateOpen,
    openCreate,
    creating,
    createError,
    create,
  }
}
