import { formatRupiah } from '#/lib/format'
import type { MaterialityValues } from '../types'

const SUMMARY_ITEMS = [
  {
    key: 'overallMateriality' as const,
    label: 'Overall Materiality (OM)',
    caption: 'Batas salah saji material secara keseluruhan.',
  },
  {
    key: 'performanceMateriality' as const,
    label: 'Performance Materiality (PM)',
    caption: 'Ambang untuk merancang prosedur audit.',
  },
  {
    key: 'clearlyTrivial' as const,
    label: 'Clearly Trivial',
    caption: 'Salah saji kecil yang tidak perlu diakumulasi.',
  },
]

export function MaterialitySummary({
  values,
}: {
  values: MaterialityValues | null
}) {
  return (
    <section aria-label="Ringkasan ambang materialitas">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {SUMMARY_ITEMS.map((item) => (
          <div
            key={item.key}
            className="min-w-0 space-y-2 rounded-xl border bg-card p-4"
          >
            <p className="text-xs font-medium text-muted-foreground">
              {item.label}
            </p>
            <p className="text-xl font-semibold tabular-nums [overflow-wrap:anywhere]">
              {values ? formatRupiah(values[item.key]) : 'Belum valid'}
            </p>
            <p className="text-xs leading-6 text-muted-foreground">
              {item.caption}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}
