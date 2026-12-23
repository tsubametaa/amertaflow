import { useSearch } from '@tanstack/react-router'
import { AlertCircle, FolderOpen, RefreshCw } from 'lucide-react'

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '#/components/ui/alert'
import { Button } from '#/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '#/components/ui/empty'
import { Skeleton } from '#/components/ui/skeleton'
import { ENGAGEMENTS_COPY } from '../constants'
import { useEngagements } from '../logic'
import { CreateEngagementDialog } from './CreateEngagementDialog'
import { EngagementCard } from './EngagementCard'

export function EngagementsScreen() {
  const state = useEngagements()
  const search = useSearch({ strict: false }) as { state?: string }
  const forcedError = search.state === 'error'
  const view = forcedError
    ? 'error'
    : state.status === 'success'
      ? state.data && state.data.length > 0
        ? 'populated'
        : 'empty'
      : state.status

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {ENGAGEMENTS_COPY.title}
          </h1>
          <p className="text-sm leading-6 text-muted-foreground">
            {ENGAGEMENTS_COPY.description}
          </p>
        </div>
        <CreateEngagementDialog
          open={state.createOpen}
          onOpenChange={state.setCreateOpen}
          creating={state.creating}
          serverError={state.createError}
          onSubmit={state.create}
        />
      </header>

      {view === 'loading' ? (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
          aria-label="Memuat daftar penugasan"
        >
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="space-y-4 rounded-xl border bg-card p-4"
            >
              <div className="flex gap-2">
                <Skeleton className="h-6 w-16 rounded-full" />
                <Skeleton className="h-6 w-32 rounded-full" />
              </div>
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-12 w-full" />
            </div>
          ))}
        </div>
      ) : null}

      {view === 'error' ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Gagal memuat penugasan</AlertTitle>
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
              <FolderOpen aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{ENGAGEMENTS_COPY.emptyTitle}</EmptyTitle>
            <EmptyDescription>
              {ENGAGEMENTS_COPY.emptyDescription}
            </EmptyDescription>
          </EmptyHeader>
          <Button type="button" className="h-12" onClick={state.openCreate}>
            {ENGAGEMENTS_COPY.createButton}
          </Button>
        </Empty>
      ) : null}

      {view === 'populated' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {state.data?.map((engagement) => (
            <EngagementCard key={engagement.id} engagement={engagement} />
          ))}
        </div>
      ) : null}
    </div>
  )
}
