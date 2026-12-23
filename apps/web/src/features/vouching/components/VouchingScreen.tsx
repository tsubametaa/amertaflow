import { Link, useSearch } from '@tanstack/react-router'
import {
  AlertCircle,
  FileCheck2,
  FileWarning,
  Play,
  RefreshCw,
} from 'lucide-react'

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
import { Spinner } from '#/components/ui/spinner'
import { VOUCHING_COPY } from '../constants'
import { useVouching } from '../logic'
import { VouchingDetailSheet } from './VouchingDetailSheet'
import { VouchingTable } from './VouchingTable'

export function VouchingScreen({ engagementId }: { engagementId: string }) {
  const state = useVouching(engagementId)
  const search = useSearch({ strict: false }) as { state?: string }
  const forcedError = search.state === 'error'
  const view = forcedError
    ? 'error'
    : state.status === 'success'
      ? !state.hasSampling
        ? 'no-sampling'
        : state.papers.length > 0
          ? 'populated'
          : 'empty'
      : state.status

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {VOUCHING_COPY.title}
          </h1>
          <p className="text-sm leading-6 text-muted-foreground">
            {VOUCHING_COPY.description}
          </p>
        </div>
        <Button
          type="button"
          className="h-12 w-full md:w-auto"
          onClick={state.startVouching}
          disabled={
            view === 'error' ||
            view === 'loading' ||
            view === 'no-sampling' ||
            state.starting
          }
        >
          {state.starting ? (
            <>
              <Spinner aria-hidden="true" />
              {VOUCHING_COPY.running}
            </>
          ) : (
            <>
              <Play aria-hidden="true" />
              {VOUCHING_COPY.run}
            </>
          )}
        </Button>
      </header>

      {state.startError ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Vouching gagal dijalankan</AlertTitle>
          <AlertDescription>{state.startError}</AlertDescription>
        </Alert>
      ) : null}

      {view === 'loading' ? (
        <div
          className="space-y-4"
          aria-busy="true"
          aria-label="Memuat kertas kerja vouching"
        >
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-md" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : null}

      {view === 'error' ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Gagal memuat vouching</AlertTitle>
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

      {view === 'no-sampling' ? (
        <Alert>
          <FileWarning aria-hidden="true" />
          <AlertTitle>{VOUCHING_COPY.noSamplingTitle}</AlertTitle>
          <AlertDescription className="space-y-4">
            <p>{VOUCHING_COPY.noSamplingDescription}</p>
            <Button asChild variant="outline" className="h-12">
              <Link
                to="/engagements/$engagementId/sampling"
                params={{ engagementId }}
              >
                {VOUCHING_COPY.openSampling}
              </Link>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {view === 'empty' ? (
        <Empty className="border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileCheck2 aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{VOUCHING_COPY.emptyTitle}</EmptyTitle>
            <EmptyDescription>
              {VOUCHING_COPY.emptyDescription}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : null}

      {view === 'populated' ? (
        <>
          <VouchingTable
            papers={state.papers}
            onSelect={(paper) => state.openPaper(paper.id)}
          />
          <VouchingDetailSheet
            paper={state.selectedPaper}
            actionPending={state.actionPending}
            actionError={state.actionError}
            onClose={state.closePaper}
            onAction={state.applyAction}
          />
        </>
      ) : null}
    </div>
  )
}
