import type { AccountType, DocumentType } from '#/features/sampling'

export type VouchingStatus =
  | 'cocok'
  | 'selisih'
  | 'dokumen_kurang'
  | 'belum_tercatat'

export type SignoffStatus = 'pending' | 'approved' | 'exception'

export type VouchingAction = 'signoff' | 'exception'

export interface VouchingPaper {
  id: string
  sampleId: string
  counterparty: string
  transactionDate: string
  accountType: AccountType
  selectedDocTypes: DocumentType[]
  glAmount: number
  vouchedAmount: number | null
  variance: number | null
  vouchingStatus: VouchingStatus
  driveFileUrl: string | null
  miniPdfUrl: string | null
  signoffStatus: SignoffStatus
  updatedAt: string
}

export interface VouchingState {
  papers: VouchingPaper[]
  hasSampling: boolean
  samplingAccountType: AccountType | null
}
