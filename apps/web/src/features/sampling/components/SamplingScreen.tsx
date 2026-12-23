import { useSearch } from '@tanstack/react-router'
import { AlertCircle, FileSearch, RefreshCw } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '#/components/ui/alert'
import { Button } from '#/components/ui/button'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '#/components/ui/empty'
import { Skeleton } from '#/components/ui/skeleton'
import { SAMPLING_COPY } from '../constants'
import { useSampling } from '../logic'
import { SamplingForm } from './SamplingForm'
import { SamplingResults } from './SamplingResults'

export function SamplingScreen({ engagementId }: { engagementId: string }) {
  const state = useSampling(engagementId)
  const search = useSearch({ strict: false }) as { state?: string }
  const forcedError = search.state === 'error'
  const view = forcedError
    ? 'error'
    : state.status === 'success'
      ? state.latestRun
        ? 'populated'
        : 'empty'
      : state.status

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          {SAMPLING_COPY.title}
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          {SAMPLING_COPY.description}
        </p>
      </header>

      {view === 'loading' ? (
        <div
          className="space-y-6"
          aria-busy="true"
          aria-label="Memuat data sampling"
        >
          <Skeleton className="h-80 w-full rounded-xl" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
        </div>
      ) : null}

      {view === 'error' ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Gagal memuat sampling</AlertTitle>
          <AlertDescription className="space-y-4">
            <p>
              {forcedError
                ? 'Mode simulasi error aktif lewat parameter state=error.'
                : (state.error ?? 'Terjadi kesalahan saat memuat data.')}
            </p>
            {!forcedError ? (
              <Button
                type="button"
                variant="outline"
                className="h-12"
                onClick={state.reload}
              >
                <RefreshCw aria-hidden="true" />
                Coba Lagi
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      {view === 'empty' || view === 'populated' ? (
        <>
          <SamplingForm
            options={state.options}
            performanceMateriality={state.performanceMateriality}
            pending={state.pending}
            error={state.runError}
            onChangeAccount={state.changeAccount}
            onToggleDoc={state.toggleDoc}
            onChangeSwitch={state.setSwitch}
            onChangeRandomSize={state.setRandomSize}
            onRun={state.run}
          />
          {view === 'empty' ? (
            <Empty className="border bg-card">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileSearch aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{SAMPLING_COPY.emptyTitle}</EmptyTitle>
                <EmptyDescription>
                  {SAMPLING_COPY.emptyDescription}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : null}
          {view === 'populated' && state.latestRun ? (
            <SamplingResults run={state.latestRun} />
          ) : null}
        </>
      ) : null}
    </div>
  )
}
