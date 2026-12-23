export type MaterialityMode = 'manual_amount' | 'benchmark_calculator'

export type BenchmarkType =
  | 'profit_before_tax'
  | 'total_revenue'
  | 'total_assets'
  | 'total_equity'
  | 'total_expenses'

export interface MaterialityValues {
  overallMateriality: number
  performanceMateriality: number
  clearlyTrivial: number
}

export interface MaterialityDraft {
  mode: MaterialityMode
  overallMateriality: string
  performanceMateriality: string
  clearlyTrivial: string
  benchmarkType: BenchmarkType
  benchmarkValue: string
  omPct: string
  pmPctOfOm: string
  trivialPctOfOm: string
  judgmentRationale: string
}

export interface MaterialityAssessment extends MaterialityValues {
  id: string
  mode: MaterialityMode
  benchmarkType: BenchmarkType | null
  benchmarkValue: number | null
  omPct: number | null
  pmPctOfOm: number | null
  trivialPctOfOm: number | null
  judgmentRationale: string
  updatedAt: string
}
