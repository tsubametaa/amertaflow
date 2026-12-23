import { Badge } from '#/components/ui/badge'
import { Card } from '#/components/ui/card'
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
import { formatDateId, formatRupiah } from '#/lib/format'
import {
  ACCOUNT_LABELS,
  TIER_BADGE_VARIANT,
  TIER_LABELS,
} from '../constants'
import type { SamplingRun } from '../types'

export function SamplingResults({ run }: { run: SamplingRun }) {
  const coverage =
    run.populationCount > 0
      ? Math.round((run.samples.length / run.populationCount) * 100)
      : 0

  const tierCounts = ([1, 2, 3, 4] as const).map((tier) => ({
    tier,
    total: run.samples.filter((sample) => sample.tier === tier).length,
  }))

  return (
    <section className="space-y-4" aria-label="Hasil sampling">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="min-w-0 space-y-2 rounded-xl border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Populasi ({ACCOUNT_LABELS[run.accountType]})
          </p>
          <p className="text-xl font-semibold tabular-nums">
            {run.populationCount} transaksi
          </p>
        </div>
        <div className="min-w-0 space-y-2 rounded-xl border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Sampel Terpilih
          </p>
          <p className="text-xl font-semibold tabular-nums">
            {run.samples.length} sampel
          </p>
        </div>
        <div className="min-w-0 space-y-2 rounded-xl border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Cakupan</p>
          <p className="text-xl font-semibold tabular-nums">{coverage}%</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {tierCounts
          .filter((item) => item.total > 0)
          .map((item) => (
            <Badge key={item.tier} variant={TIER_BADGE_VARIANT[item.tier]}>
              {TIER_LABELS[item.tier]}: {item.total}
            </Badge>
          ))}
      </div>

      {run.samples.length === 0 ? (
        <Empty className="border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <span aria-hidden="true">0</span>
            </EmptyMedia>
            <EmptyTitle>Tidak ada sampel terpilih</EmptyTitle>
            <EmptyDescription>
              Aktifkan prioritas atau tambah jumlah sampel acak, lalu jalankan
              ulang otomasi sampling.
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
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Rekanan</TableHead>
                  <TableHead className="text-end">Nominal</TableHead>
                  <TableHead>Alasan Terpilih</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {run.samples.map((sample) => (
                  <TableRow key={sample.id}>
                    <TableCell className="font-medium">{sample.id}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDateId(sample.date)}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {sample.counterparty}
                    </TableCell>
                    <TableCell className="text-end font-medium whitespace-nowrap tabular-nums">
                      {formatRupiah(sample.amount)}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="flex flex-wrap gap-2">
                        {sample.reasons.map((reason) => (
                          <Badge
                            key={reason}
                            variant={TIER_BADGE_VARIANT[sample.tier]}
                          >
                            {reason}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:hidden">
            {run.samples.map((sample) => (
              <Card key={sample.id} className="min-w-0 gap-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 text-sm font-semibold break-words">
                    {sample.id}
                  </p>
                  <Badge variant={TIER_BADGE_VARIANT[sample.tier]}>
                    {TIER_LABELS[sample.tier]}
                  </Badge>
                </div>
                <p className="text-sm break-words">{sample.counterparty}</p>
                <p className="text-xs leading-5 text-muted-foreground break-words">
                  {formatDateId(sample.date)} - {sample.description}
                </p>
                <p className="text-base font-medium tabular-nums break-words">
                  {formatRupiah(sample.amount)}
                </p>
                <div className="flex flex-wrap gap-2">
                  {sample.reasons.map((reason) => (
                    <Badge
                      key={reason}
                      variant={TIER_BADGE_VARIANT[sample.tier]}
                    >
                      {reason}
                    </Badge>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
