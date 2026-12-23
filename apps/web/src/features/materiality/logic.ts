import * as React from 'react'
import { useServerFn } from '@tanstack/react-start'
import { toast } from 'sonner'

import { useAsyncData } from '#/hooks/use-async'
import { errorMessage } from '#/lib/format'
import {
  BENCHMARK_OPTIONS,
  DEFAULT_MATERIALITY_DRAFT,
  DEFAULT_PM_PCT_OF_OM,
  DEFAULT_TRIVIAL_PCT_OF_OM,
} from './constants'
import {
  calculateMateriality,
  draftFromAssessment,
  getMaterialityFn,
  previewMateriality,
  saveMaterialityFn,
} from './functions'
import type {
  BenchmarkType,
  MaterialityAssessment,
  MaterialityDraft,
} from './types'

export function useMateriality(engagementId: string) {
  const fetchAssessment = useServerFn(getMaterialityFn)
  const saveRequest = useServerFn(saveMaterialityFn)
  const loader = React.useCallback(
    () => fetchAssessment({ data: { engagementId } }),
    [fetchAssessment, engagementId],
  )
  const {
    status,
    data: loaded,
    error,
    reload,
  } = useAsyncData<MaterialityAssessment | null>(
    loader,
    'Gagal memuat penilaian materialitas.',
    engagementId,
  )

  const [draft, setDraft] = React.useState<MaterialityDraft>(
    DEFAULT_MATERIALITY_DRAFT,
  )
  const [saved, setSaved] = React.useState<MaterialityAssessment | null>(
    null,
  )
  const [formOpen, setFormOpen] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (status !== 'success') return
    setSaved(loaded)
    if (loaded) {
      setDraft(draftFromAssessment(loaded))
      setFormOpen(true)
    }
  }, [status, loaded])

  const updateField = React.useCallback(
    <K extends keyof MaterialityDraft>(
      field: K,
      value: MaterialityDraft[K],
    ) => {
      setFormError(null)
      setDraft((prev) => ({ ...prev, [field]: value }))
    },
    [],
  )

  const changeBenchmark = React.useCallback((type: BenchmarkType) => {
    const option = BENCHMARK_OPTIONS.find((item) => item.value === type)
    setFormError(null)
    setDraft((prev) => ({
      ...prev,
      benchmarkType: type,
      omPct: String(option?.defaultOmPct ?? prev.omPct),
      pmPctOfOm: String(DEFAULT_PM_PCT_OF_OM),
      trivialPctOfOm: String(DEFAULT_TRIVIAL_PCT_OF_OM),
    }))
  }, [])

  const openForm = React.useCallback(() => {
    setFormError(null)
    setFormOpen(true)
  }, [])

  const save = React.useCallback(async () => {
    const calculation = calculateMateriality(draft)
    if (!calculation.ok) {
      setFormError(calculation.error)
      return
    }
    setPending(true)
    setFormError(null)
    try {
      const result = await saveRequest({
        data: { engagementId, draft },
      })
      setSaved(result)
      setDraft(draftFromAssessment(result))
      setFormOpen(true)
      toast.success('Materialitas berhasil disimpan.')
    } catch (err) {
      setFormError(errorMessage(err, 'Gagal menyimpan materialitas.'))
    } finally {
      setPending(false)
    }
  }, [draft, engagementId, saveRequest])

  return {
    status,
    error,
    reload,
    saved,
    draft,
    preview: previewMateriality(draft),
    formOpen,
    openForm,
    pending,
    formError,
    updateField,
    changeBenchmark,
    save,
  }
}
