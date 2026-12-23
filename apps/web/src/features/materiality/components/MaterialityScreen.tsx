import { useSearch } from '@tanstack/react-router'
import { AlertCircle, RefreshCw, Scale } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '#/components/ui/alert'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '#/components/ui/empty'
import { Skeleton } from '#/components/ui/skeleton'
import { formatDateId } from '#/lib/format'
import { MATERIALITY_COPY } from '../constants'
import { useMateriality } from '../logic'
import { MaterialityForm } from './MaterialityForm'
import { MaterialitySummary } from './MaterialitySummary'

export function MaterialityScreen({
  engagementId,
}: {
  engagementId: string
}) {
  const state = useMateriality(engagementId)
  const search = useSearch({ strict: false }) as { state?: string }
  const forcedError = search.state === 'error'
  const view = forcedError
    ? 'error'
    : state.status === 'success'
      ? state.formOpen || state.saved
        ? 'populated'
        : 'empty'
      : state.status

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {MATERIALITY_COPY.title}
          </h1>
          <p className="text-sm leading-6 text-muted-foreground">
            {MATERIALITY_COPY.description}
          </p>
        </div>
        {state.saved && view !== 'error' ? (
          <Badge variant="success" className="w-fit">
            Tersimpan {formatDateId(state.saved.updatedAt)}
          </Badge>
        ) : null}
      </header>

      {view === 'loading' ? (
        <div
          className="space-y-6"
          aria-busy="true"
          aria-label="Memuat penilaian materialitas"
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="min-w-0 space-y-2 rounded-xl border bg-card p-4">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-4 w-full" />
              </div>
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : null}

      {view === 'error' ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Gagal memuat materialitas</AlertTitle>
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

      {view === 'empty' ? (
        <Empty className="border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Scale aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{MATERIALITY_COPY.emptyTitle}</EmptyTitle>
            <EmptyDescription>
              {MATERIALITY_COPY.emptyDescription}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              className="h-12"
              onClick={state.openForm}
            >
              {MATERIALITY_COPY.emptyAction}
            </Button>
          </EmptyContent>
        </Empty>
      ) : null}

      {view === 'populated' ? (
        <>
          <MaterialitySummary values={state.preview} />
          <MaterialityForm
            draft={state.draft}
            pending={state.pending}
            error={state.formError}
            updateField={state.updateField}
            changeBenchmark={state.changeBenchmark}
            onSave={state.save}
          />
        </>
      ) : null}
    </div>
  )
}
