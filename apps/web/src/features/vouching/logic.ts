import * as React from 'react'
import { useServerFn } from '@tanstack/react-start'
import { toast } from 'sonner'

import { useAsyncData } from '#/hooks/use-async'
import { errorMessage } from '#/lib/format'
import {
  applyVouchingActionFn,
  getVouchingFn,
  startVouchingFn,
} from './functions'
import type {
  VouchingAction,
  VouchingPaper,
  VouchingState,
} from './types'

export function useVouching(engagementId: string) {
  const fetchState = useServerFn(getVouchingFn)
  const startRequest = useServerFn(startVouchingFn)
  const actionRequest = useServerFn(applyVouchingActionFn)
  const loader = React.useCallback(
    () => fetchState({ data: { engagementId } }),
    [fetchState, engagementId],
  )
  const { reload, ...asyncState } = useAsyncData<VouchingState>(
    loader,
    'Gagal memuat kertas kerja vouching.',
    engagementId,
  )

  const [override, setOverride] = React.useState<VouchingPaper[] | null>(
    null,
  )
  const [starting, setStarting] = React.useState(false)
  const [startError, setStartError] = React.useState<string | null>(null)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [actionPending, setActionPending] = React.useState(false)
  const [actionError, setActionError] = React.useState<string | null>(null)

  React.useEffect(() => {
    setOverride(null)
    setSelectedId(null)
    setStartError(null)
    setActionError(null)
  }, [engagementId])

  const serverPapers = asyncState.data?.papers ?? []
  const papers = override ?? serverPapers

  const startVouching = React.useCallback(async () => {
    setStarting(true)
    setStartError(null)
    try {
      const result = await startRequest({ data: { engagementId } })
      setOverride(result.papers)
      toast.success(
        result.createdCount > 0
          ? `${result.createdCount} kertas kerja dibuat dari sampel terbaru.`
          : 'Kertas kerja sudah sinkron dengan sampel terbaru.',
      )
    } catch (err) {
      setStartError(errorMessage(err, 'Gagal menjalankan vouching.'))
    } finally {
      setStarting(false)
    }
  }, [engagementId, startRequest])

  const openPaper = React.useCallback((paperId: string) => {
    setSelectedId(paperId)
    setActionError(null)
  }, [])

  const closePaper = React.useCallback((open: boolean) => {
    if (!open) {
      setSelectedId(null)
      setActionError(null)
    }
  }, [])

  const applyAction = React.useCallback(
    async (paperId: string, action: VouchingAction) => {
      setActionPending(true)
      setActionError(null)
      try {
        const updated = await actionRequest({
          data: { engagementId, paperId, action },
        })
        setOverride(
          papers.map((paper) =>
            paper.id === updated.id ? updated : paper,
          ),
        )
        toast.success(
          action === 'signoff'
            ? 'Kertas kerja disetujui.'
            : 'Kertas kerja ditandai exception.',
        )
      } catch (err) {
        setActionError(errorMessage(err, 'Gagal memperbarui kertas kerja.'))
      } finally {
        setActionPending(false)
      }
    },
    [actionRequest, engagementId, papers],
  )

  return {
    status: asyncState.status,
    error: asyncState.error,
    reload,
    hasSampling: asyncState.data?.hasSampling ?? false,
    papers,
    selectedPaper:
      papers.find((paper) => paper.id === selectedId) ?? null,
    openPaper,
    closePaper,
    starting,
    startError,
    startVouching,
    actionPending,
    actionError,
    applyAction,
  }
}
