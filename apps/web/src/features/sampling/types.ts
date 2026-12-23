export type AccountType =
  | 'inventory'
  | 'revenue'
  | 'cogs'
  | 'fixed_assets'
  | 'operating_expenses'
  | 'accounts_payable'
  | 'accounts_receivable'
  | 'other'

export type DocumentType =
  | 'invoice'
  | 'faktur_pajak'
  | 'purchase_order'
  | 'request_order'
  | 'bast'
  | 'agreement'
  | 'delivery_order'
  | 'goods_receipt_note'
  | 'sales_order'
  | 'bank_statement'
  | 'journal_voucher'
  | 'other'

export type SampleTier = 1 | 2 | 3 | 4

export interface PopulationRow {
  id: string
  date: string
  counterparty: string
  description: string
  amount: number
  missingDocs: DocumentType[]
  isWeekend: boolean
  isRound: boolean
}

export interface SampleRow {
  id: string
  date: string
  counterparty: string
  description: string
  amount: number
  tier: SampleTier
  reasons: string[]
  hasCompleteDocs: boolean
  isWeekend: boolean
  isRound: boolean
  isAnomaly: boolean
}

export interface SamplingOptions {
  accountType: AccountType
  selectedDocTypes: DocumentType[]
  includeIncomplete: boolean
  includeAnomaly: boolean
  randomSampleSize: number
}

export interface SamplingRun {
  id: string
  accountType: AccountType
  selectedDocTypes: DocumentType[]
  includeIncomplete: boolean
  includeAnomaly: boolean
  randomSampleSize: number
  populationCount: number
  samples: SampleRow[]
  createdAt: string
}

export interface SamplingState {
  latestRun: SamplingRun | null
  performanceMateriality: number | null
}
