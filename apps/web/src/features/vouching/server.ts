import { auditApi } from '#/server/audit-client'
import { requireEngagementAccess } from '#/server/access'
import type { SampleRow } from '#/features/sampling'
import { deriveWorkingPaper } from './domain'
import type {
  VouchingAction,
  VouchingPaper,
  VouchingState,
} from './types'

export async function getVouchingState(
  userId: string,
  engagementId: string,
): Promise<VouchingState> {
  return auditApi.getVouchingState(userId, engagementId)
}

export async function startVouching(
  userId: string,
  engagementId: string,
): Promise<{ papers: VouchingPaper[]; createdCount: number }> {
  await requireEngagementAccess(userId, engagementId)
  const sampling = await auditApi.getSamplingState(userId, engagementId)
  const run = sampling.latestRun
  if (!run) {
    throw new Error(
      'Belum ada hasil sampling. Jalankan otomasi sampling terlebih dahulu.',
    )
  }
  const drafts = run.samples.map((sample, index) => {
    const derived = deriveWorkingPaper(sample as SampleRow, index, {
      accountType: run.accountType,
      selectedDocTypes: run.selectedDocTypes,
      engagementId,
    })
    return {
      sampleId: derived.sampleId,
      counterparty: derived.counterparty,
      transactionDate: derived.transactionDate,
      accountType: derived.accountType,
      selectedDocTypes: derived.selectedDocTypes,
      glAmount: derived.glAmount,
      vouchedAmount: derived.vouchedAmount,
      variance: derived.variance,
      vouchingStatus: derived.vouchingStatus,
      driveFileUrl: derived.driveFileUrl,
      miniPdfUrl: derived.miniPdfUrl,
    }
  })
  return auditApi.syncVouchingPapers(userId, engagementId, drafts)
}

export async function applyVouchingAction(
  userId: string,
  engagementId: string,
  paperId: string,
  action: VouchingAction,
): Promise<VouchingPaper> {
  return auditApi.applyVouchingAction(userId, engagementId, paperId, action)
}

export async function getMiniPdfData(
  userId: string,
  engagementId: string,
  sampleId: string,
): Promise<{
  clientName: string
  fiscalYear: number
  paper: VouchingPaper
} | null> {
  return auditApi.getMiniPdfData(userId, engagementId, sampleId)
}
