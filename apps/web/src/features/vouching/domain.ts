import type {
  AccountType,
  DocumentType,
  SampleRow,
} from '#/features/sampling'
import type { VouchingStatus } from './types'

export interface DerivedWorkingPaper {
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
  miniPdfUrl: string
}

// shortcut: bukti vouching disimulasikan deterministik, ganti dengan hasil webhook n8n saat BFF aktif.
export function deriveWorkingPaper(
  sample: SampleRow,
  index: number,
  context: {
    accountType: AccountType
    selectedDocTypes: DocumentType[]
    engagementId: string
  },
): DerivedWorkingPaper {
  let status: VouchingStatus
  let vouchedAmount: number | null = null
  let variance: number | null = null

  if (!sample.hasCompleteDocs) {
    status = 'dokumen_kurang'
  } else {
    const slot = index % 5
    if (slot === 3) {
      status = 'selisih'
      const adjustment = Math.max(
        1000,
        Math.round((sample.amount * 0.025) / 1000) * 1000,
      )
      vouchedAmount = sample.amount - adjustment
      variance = sample.amount - vouchedAmount
    } else if (slot === 4) {
      status = 'belum_tercatat'
    } else {
      status = 'cocok'
      vouchedAmount = sample.amount
      variance = 0
    }
  }

  const miniPdfUrl = `/api/mini-pdf/${encodeURIComponent(sample.id)}?engagementId=${context.engagementId}`
  return {
    sampleId: sample.id,
    counterparty: sample.counterparty,
    transactionDate: sample.date,
    accountType: context.accountType,
    selectedDocTypes: context.selectedDocTypes,
    glAmount: sample.amount,
    vouchedAmount,
    variance,
    vouchingStatus: status,
    driveFileUrl: null,
    miniPdfUrl,
  }
}

function hashString(input: string): number {
  let hash = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function paperDocumentPresence(
  paper: { sampleId: string; vouchingStatus: VouchingStatus; selectedDocTypes: DocumentType[] },
  docIndex: number,
): boolean {
  if (paper.vouchingStatus !== 'dokumen_kurang') return true
  if (paper.selectedDocTypes.length === 0) return true
  const missingIndex = hashString(paper.sampleId) % paper.selectedDocTypes.length
  return docIndex !== missingIndex
}
