import {
  AlertCircle,
  AlertTriangle,
  Check,
  ExternalLink,
  X,
} from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '#/components/ui/alert'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet'
import { Spinner } from '#/components/ui/spinner'
import { ACCOUNT_LABELS, DOCUMENT_LABELS } from '#/features/sampling'
import { formatDateId, formatRupiah } from '#/lib/format'
import { cn } from '#/lib/utils'
import {
  SIGNOFF_LABELS,
  VOUCHING_BADGE_VARIANT,
  VOUCHING_COPY,
  VOUCHING_STATUS_LABELS,
} from '../constants'
import { paperDocumentPresence } from '../domain'
import type { VouchingAction, VouchingPaper } from '../types'

interface VouchingDetailSheetProps {
  paper: VouchingPaper | null
  actionPending: boolean
  actionError: string | null
  onClose: (open: boolean) => void
  onAction: (paperId: string, action: VouchingAction) => void
}

export function VouchingDetailSheet({
  paper,
  actionPending,
  actionError,
  onClose,
  onAction,
}: VouchingDetailSheetProps) {
  if (!paper) return null

  const variance = paper.variance
  const hasVariance = variance !== null && variance !== 0

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent
        side="right"
        className="h-dvh max-h-dvh w-full gap-0 overflow-hidden p-0 sm:max-w-xl"
      >
        <SheetHeader className="shrink-0 gap-2 border-b p-4 pt-[max(1rem,env(safe-area-inset-top))] pe-16 md:px-6 md:pt-[max(1.5rem,env(safe-area-inset-top))]">
          <div className="flex flex-wrap gap-2">
            <Badge variant={VOUCHING_BADGE_VARIANT[paper.vouchingStatus]}>
              {VOUCHING_STATUS_LABELS[paper.vouchingStatus]}
            </Badge>
            <Badge
              variant={
                paper.signoffStatus === 'approved'
                  ? 'success'
                  : paper.signoffStatus === 'exception'
                    ? 'destructive'
                    : 'outline'
              }
            >
              {SIGNOFF_LABELS[paper.signoffStatus]}
            </Badge>
          </div>
          <SheetTitle className="text-lg">
            {VOUCHING_COPY.detailTitle} {paper.sampleId}
          </SheetTitle>
          <SheetDescription className="text-sm leading-6">
            {paper.counterparty} - {ACCOUNT_LABELS[paper.accountType]} -{' '}
            {formatDateId(paper.transactionDate)}
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6">
          <div className="space-y-6">
            <section className="space-y-2" aria-label="Perbandingan angka">
              <h3 className="text-base font-medium">Perbandingan Angka</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="min-w-0 space-y-2 rounded-md border p-4">
                  <p className="text-xs text-muted-foreground">Nominal GL</p>
                  <p className="font-medium break-words tabular-nums">
                    {formatRupiah(paper.glAmount)}
                  </p>
                </div>
                <div className="min-w-0 space-y-2 rounded-md border p-4">
                  <p className="text-xs text-muted-foreground">
                    Nilai Vouching
                  </p>
                  <p className="font-medium break-words tabular-nums">
                    {paper.vouchedAmount === null
                      ? 'Belum ada bukti'
                      : formatRupiah(paper.vouchedAmount)}
                  </p>
                </div>
                <div className="min-w-0 space-y-2 rounded-md border p-4">
                  <p className="text-xs text-muted-foreground">Selisih</p>
                  <p
                    className={cn(
                      'font-medium break-words tabular-nums',
                      hasVariance && 'text-warning',
                    )}
                  >
                    {variance === null ? '-' : formatRupiah(variance)}
                  </p>
                </div>
              </div>
            </section>

            <section className="space-y-2" aria-label="Dokumen KKA terpilih">
              <h3 className="text-base font-medium">Dokumen KKA Terpilih</h3>
              <ul className="space-y-2">
                {paper.selectedDocTypes.map((doc, docIndex) => {
                  const present = paperDocumentPresence(paper, docIndex)
                  return (
                    <li
                      key={doc}
                      className="flex min-h-12 items-center justify-between gap-2 rounded-md border p-2 text-sm"
                    >
                      <span className="min-w-0 break-words">
                        {DOCUMENT_LABELS[doc]}
                      </span>
                      <span
                        className={cn(
                          'flex shrink-0 items-center gap-2 text-xs font-medium',
                          present ? 'text-success' : 'text-destructive',
                        )}
                      >
                        {present ? (
                          <Check className="size-4" aria-hidden="true" />
                        ) : (
                          <X className="size-4" aria-hidden="true" />
                        )}
                        {present ? 'Tersedia' : 'Belum ditemukan'}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>

            {paper.miniPdfUrl ? (
              <Button asChild variant="outline" className="h-12 w-full">
                <a
                  href={paper.miniPdfUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink aria-hidden="true" />
                  {VOUCHING_COPY.openMiniPdf}
                </a>
              </Button>
            ) : null}
          </div>
        </div>

        <div className="shrink-0 space-y-4 border-t bg-background px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-6">
          {actionError ? (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <AlertTitle>Aksi gagal</AlertTitle>
              <AlertDescription>{actionError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              type="button"
              className="h-12"
              disabled={actionPending}
              onClick={() => onAction(paper.id, 'signoff')}
            >
              {actionPending ? (
                <Spinner aria-hidden="true" />
              ) : (
                <Check aria-hidden="true" />
              )}
              {VOUCHING_COPY.signoff}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 border-destructive/40 text-destructive hover:text-destructive"
              disabled={actionPending}
              onClick={() => onAction(paper.id, 'exception')}
            >
              <AlertTriangle aria-hidden="true" />
              {VOUCHING_COPY.exception}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
