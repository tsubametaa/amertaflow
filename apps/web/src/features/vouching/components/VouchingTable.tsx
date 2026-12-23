import * as React from 'react'
import { Check, FileCheck2, X } from 'lucide-react'

import { Badge } from '#/components/ui/badge'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '#/components/ui/empty'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '#/components/ui/tabs'
import {
  ACCOUNT_LABELS,
  DOCUMENT_LABELS,
  type DocumentType,
} from '#/features/sampling'
import { formatDateId, formatRupiah } from '#/lib/format'
import {
  SIGNOFF_LABELS,
  VOUCHING_BADGE_VARIANT,
  VOUCHING_STATUSES,
  VOUCHING_STATUS_LABELS,
} from '../constants'
import { paperDocumentPresence } from '../domain'
import type { VouchingPaper, VouchingStatus } from '../types'

export function VouchingTable({
  papers,
  onSelect,
}: {
  papers: VouchingPaper[]
  onSelect: (paper: VouchingPaper) => void
}) {
  const [status, setStatus] = React.useState<VouchingStatus>('cocok')

  const allDocs = React.useMemo(() => {
    const seen: DocumentType[] = []
    for (const paper of papers) {
      for (const doc of paper.selectedDocTypes) {
        if (!seen.includes(doc)) seen.push(doc)
      }
    }
    return seen
  }, [papers])

  const counts = React.useMemo(() => {
    const map = new Map<VouchingStatus, number>()
    for (const item of VOUCHING_STATUSES) {
      map.set(item, papers.filter((paper) => paper.vouchingStatus === item).length)
    }
    return map
  }, [papers])

  return (
    <Tabs
      value={status}
      onValueChange={(value) => setStatus(value as VouchingStatus)}
      className="gap-4"
    >
      <TabsList className="grid h-auto w-full grid-cols-2 gap-2 p-2 md:grid-cols-4">
        {VOUCHING_STATUSES.map((item) => (
          <TabsTrigger
            key={item}
            value={item}
            className="h-auto min-h-12 min-w-0 px-2 py-2 text-center whitespace-normal"
          >
            <span className="min-w-0 break-words">
              {VOUCHING_STATUS_LABELS[item]}{' '}
              <span className="text-xs tabular-nums">
                ({counts.get(item) ?? 0})
              </span>
            </span>
          </TabsTrigger>
        ))}
      </TabsList>

      {VOUCHING_STATUSES.map((item) => {
        const filtered = papers.filter(
          (paper) => paper.vouchingStatus === item,
        )
        return (
          <TabsContent key={item} value={item} className="space-y-4">
            {filtered.length === 0 ? (
              <Empty className="border bg-card">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <FileCheck2 aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>
                    Tidak ada kertas kerja berstatus{' '}
                    {VOUCHING_STATUS_LABELS[item]}
                  </EmptyTitle>
                  <EmptyDescription>
                    Jalankan ulang vouching setelah sampel atau dokumen PBC
                    diperbarui.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <>
                <div className="hidden rounded-xl border bg-card xl:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sampel</TableHead>
                        <TableHead>Rekanan</TableHead>
                        <TableHead>Tanggal</TableHead>
                        <TableHead className="text-end">Nominal GL</TableHead>
                        {allDocs.map((doc) => (
                          <TableHead key={doc} className="text-center">
                            {DOCUMENT_LABELS[doc]}
                          </TableHead>
                        ))}
                        <TableHead>Status</TableHead>
                        <TableHead>Sign-off</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((paper) => (
                        <TableRow
                          key={paper.id}
                          tabIndex={0}
                          role="button"
                          aria-label={`Buka detail ${paper.sampleId}`}
                          className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                          onClick={() => onSelect(paper)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              onSelect(paper)
                            }
                          }}
                        >
                          <TableCell className="font-medium">
                            {paper.sampleId}
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            {paper.counterparty}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {formatDateId(paper.transactionDate)}
                          </TableCell>
                          <TableCell className="text-end font-medium whitespace-nowrap tabular-nums">
                            {formatRupiah(paper.glAmount)}
                          </TableCell>
                          {allDocs.map((doc) => {
                            const docIndex =
                              paper.selectedDocTypes.indexOf(doc)
                            const present =
                              docIndex < 0
                                ? true
                                : paperDocumentPresence(paper, docIndex)
                            return (
                              <TableCell key={doc} className="text-center">
                                {present ? (
                                  <Check
                                    className="mx-auto size-4 text-success"
                                    aria-label="Dokumen tersedia"
                                  />
                                ) : (
                                  <X
                                    className="mx-auto size-4 text-destructive"
                                    aria-label="Dokumen belum ditemukan"
                                  />
                                )}
                              </TableCell>
                            )
                          })}
                          <TableCell>
                            <Badge variant={VOUCHING_BADGE_VARIANT[paper.vouchingStatus]}>
                              {VOUCHING_STATUS_LABELS[paper.vouchingStatus]}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                            {SIGNOFF_LABELS[paper.signoffStatus]}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:hidden">
                  {filtered.map((paper) => {
                    const presentCount = paper.selectedDocTypes.filter(
                      (_, docIndex) =>
                        paperDocumentPresence(paper, docIndex),
                    ).length
                    return (
                      <button
                        key={paper.id}
                        type="button"
                        onClick={() => onSelect(paper)}
                        className="w-full min-w-0 rounded-xl border bg-card p-4 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="min-w-0 text-sm font-semibold break-words">
                              {paper.sampleId}
                            </span>
                            <Badge variant={VOUCHING_BADGE_VARIANT[paper.vouchingStatus]}>
                              {VOUCHING_STATUS_LABELS[paper.vouchingStatus]}
                            </Badge>
                          </div>
                          <p className="text-sm break-words">
                            {paper.counterparty}
                          </p>
                          <p className="text-xs leading-5 text-muted-foreground break-words">
                            {formatDateId(paper.transactionDate)} -{' '}
                            {ACCOUNT_LABELS[paper.accountType]}
                          </p>
                          <p className="text-base font-medium break-words tabular-nums">
                            {formatRupiah(paper.glAmount)}
                          </p>
                          <p className="text-xs leading-5 text-muted-foreground break-words">
                            KKA {presentCount} dari{' '}
                            {paper.selectedDocTypes.length} dokumen -{' '}
                            {SIGNOFF_LABELS[paper.signoffStatus]}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </TabsContent>
        )
      })}
    </Tabs>
  )
}
