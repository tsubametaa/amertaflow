import { auditApi } from '#/server/audit-client'
import type {
  MaterialityAssessment,
  MaterialityDraft,
  MaterialityValues,
} from './types'

export async function getMaterialityAssessment(
  userId: string,
  engagementId: string,
): Promise<MaterialityAssessment | null> {
  return auditApi.getMateriality(userId, engagementId)
}

export async function saveMaterialityAssessment(
  userId: string,
  engagementId: string,
  draft: MaterialityDraft,
  values: MaterialityValues,
): Promise<MaterialityAssessment> {
  const isBenchmark = draft.mode === 'benchmark_calculator'
  return auditApi.saveMateriality(userId, engagementId, {
    mode: draft.mode,
    benchmarkType: isBenchmark ? draft.benchmarkType : null,
    benchmarkValue: isBenchmark ? Number(draft.benchmarkValue) : null,
    omPct: isBenchmark ? Number(draft.omPct) : null,
    pmPctOfOm: isBenchmark ? Number(draft.pmPctOfOm) : null,
    trivialPctOfOm: isBenchmark ? Number(draft.trivialPctOfOm) : null,
    overallMateriality: values.overallMateriality,
    performanceMateriality: values.performanceMateriality,
    clearlyTrivial: values.clearlyTrivial,
    judgmentRationale: draft.judgmentRationale.trim(),
  })
}
