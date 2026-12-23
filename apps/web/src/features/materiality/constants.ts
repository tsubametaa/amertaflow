import type {
  BenchmarkType,
  MaterialityDraft,
  MaterialityMode,
} from './types'

export const MATERIALITY_MODES: MaterialityMode[] = [
  'manual_amount',
  'benchmark_calculator',
]

export const MODE_LABELS: Record<MaterialityMode, string> = {
  manual_amount: 'Input Manual',
  benchmark_calculator: 'Kalkulator Benchmark',
}

export interface BenchmarkOption {
  value: BenchmarkType
  label: string
  description: string
  defaultOmPct: number
}

export const BENCHMARK_OPTIONS: BenchmarkOption[] = [
  {
    value: 'profit_before_tax',
    label: 'Laba Sebelum Pajak',
    description: 'Umumnya 5% dari laba sebelum pajak.',
    defaultOmPct: 5,
  },
  {
    value: 'total_revenue',
    label: 'Total Pendapatan',
    description: 'Umumnya 0,5% sampai 1% dari pendapatan.',
    defaultOmPct: 1,
  },
  {
    value: 'total_assets',
    label: 'Total Aset',
    description: 'Umumnya 0,5% sampai 1% dari total aset.',
    defaultOmPct: 0.5,
  },
  {
    value: 'total_equity',
    label: 'Total Ekuitas',
    description: 'Umumnya 1% sampai 2% dari total ekuitas.',
    defaultOmPct: 1,
  },
  {
    value: 'total_expenses',
    label: 'Total Beban',
    description: 'Umumnya 1% sampai 2% dari total beban.',
    defaultOmPct: 1,
  },
]

export const BENCHMARK_TYPES = BENCHMARK_OPTIONS.map(
  (option) => option.value,
)

export const DEFAULT_PM_PCT_OF_OM = 75
export const DEFAULT_TRIVIAL_PCT_OF_OM = 5

export const DEFAULT_MATERIALITY_DRAFT: MaterialityDraft = {
  mode: 'manual_amount',
  overallMateriality: '100000000',
  performanceMateriality: '50000000',
  clearlyTrivial: '3000000',
  benchmarkType: 'profit_before_tax',
  benchmarkValue: '',
  omPct: '5',
  pmPctOfOm: String(DEFAULT_PM_PCT_OF_OM),
  trivialPctOfOm: String(DEFAULT_TRIVIAL_PCT_OF_OM),
  judgmentRationale: '',
}

export const MATERIALITY_COPY = {
  title: 'Materialitas SA 320',
  description:
    'Tetapkan overall materiality, performance materiality, dan clearly trivial beserta alasan judgment.',
  save: 'Simpan Materialitas',
  saving: 'Menyimpan...',
  emptyTitle: 'Materialitas belum ditetapkan',
  emptyDescription:
    'Isi ambang materialitas secara manual atau hitung lewat kalkulator benchmark.',
  emptyAction: 'Isi Materialitas',
} as const
