import * as React from 'react'
import { useServerFn } from '@tanstack/react-start'
import { toast } from 'sonner'

import { useAsyncData } from '#/hooks/use-async'
import { errorMessage } from '#/lib/format'
import {
  ACCOUNT_DOCUMENT_PROFILES,
  DEFAULT_RANDOM_SAMPLE_SIZE,
} from './constants'
import { getSamplingFn, runSamplingFn } from './functions'
import type {
  AccountType,
  DocumentType,
  SamplingOptions,
  SamplingRun,
  SamplingState,
} from './types'

function initialOptions(accountType: AccountType = 'revenue'): SamplingOptions {
  return {
    accountType,
    selectedDocTypes: [...ACCOUNT_DOCUMENT_PROFILES[accountType]],
    includeIncomplete: true,
    includeAnomaly: true,
    randomSampleSize: DEFAULT_RANDOM_SAMPLE_SIZE,
  }
}

export function useSampling(engagementId: string) {
  const fetchState = useServerFn(getSamplingFn)
  const runRequest = useServerFn(runSamplingFn)
  const loader = React.useCallback(
    () => fetchState({ data: { engagementId } }),
    [fetchState, engagementId],
  )
  const { reload, ...asyncState } = useAsyncData<SamplingState>(
    loader,
    'Gagal memuat data sampling.',
    engagementId,
  )

  const [options, setOptions] = React.useState<SamplingOptions>(() =>
    initialOptions(),
  )
  const [latestRun, setLatestRun] = React.useState<SamplingRun | null>(null)
  const [pending, setPending] = React.useState(false)
  const [runError, setRunError] = React.useState<string | null>(null)

  React.useEffect(() => {
    setLatestRun(null)
  }, [engagementId])

  const changeAccount = React.useCallback((accountType: AccountType) => {
    setRunError(null)
    setOptions({
      accountType,
      selectedDocTypes: [...ACCOUNT_DOCUMENT_PROFILES[accountType]],
      includeIncomplete: true,
      includeAnomaly: true,
      randomSampleSize: DEFAULT_RANDOM_SAMPLE_SIZE,
    })
  }, [])

  const toggleDoc = React.useCallback(
    (doc: DocumentType, checked: boolean) => {
      setRunError(null)
      setOptions((prev) => ({
        ...prev,
        selectedDocTypes: checked
          ? [...new Set([...prev.selectedDocTypes, doc])]
          : prev.selectedDocTypes.filter((item) => item !== doc),
      }))
    },
    [],
  )

  const setSwitch = React.useCallback(
    (field: 'includeIncomplete' | 'includeAnomaly', value: boolean) => {
      setRunError(null)
      setOptions((prev) => ({ ...prev, [field]: value }))
    },
    [],
  )

  const setRandomSize = React.useCallback((value: string) => {
    setRunError(null)
    const parsed = value === '' ? 0 : Math.trunc(Number(value))
    setOptions((prev) => ({
      ...prev,
      randomSampleSize: Number.isFinite(parsed) ? parsed : 0,
    }))
  }, [])

  const run = React.useCallback(async () => {
    if (options.selectedDocTypes.length === 0) {
      setRunError('Pilih minimal satu jenis dokumen PBC.')
      return
    }
    if (
      options.randomSampleSize < 0 ||
      options.randomSampleSize > 25 ||
      !Number.isInteger(options.randomSampleSize)
    ) {
      setRunError('Jumlah sampel acak harus bilangan bulat 0 sampai 25.')
      return
    }
    setPending(true)
    setRunError(null)
    try {
      const result = await runRequest({
        data: { engagementId, options },
      })
      setLatestRun(result)
      toast.success(
        `${result.samples.length} sampel dipilih dari ${result.populationCount} transaksi.`,
      )
    } catch (err) {
      setRunError(errorMessage(err, 'Gagal menjalankan otomasi sampling.'))
    } finally {
      setPending(false)
    }
  }, [engagementId, options, runRequest])

  const resolvedRun = latestRun ?? asyncState.data?.latestRun ?? null

  return {
    status: asyncState.status,
    error: asyncState.error,
    reload,
    performanceMateriality:
      asyncState.data?.performanceMateriality ?? null,
    latestRun: resolvedRun,
    options,
    pending,
    runError,
    changeAccount,
    toggleDoc,
    setSwitch,
    setRandomSize,
    run,
  }
}
