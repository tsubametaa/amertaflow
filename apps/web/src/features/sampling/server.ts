import { auditApi } from '#/server/audit-client'
import { requireEngagementAccess } from '#/server/access'
import {
  DEFAULT_PERFORMANCE_MATERIALITY,
  POPULATION_SIZE,
} from './constants'
import { buildSamplePopulation, createAuditSample } from './domain'
import type {
  SamplingOptions,
  SamplingRun,
  SamplingState,
} from './types'

export async function getSamplingState(
  userId: string,
  engagementId: string,
): Promise<SamplingState> {
  return auditApi.getSamplingState(userId, engagementId)
}

export async function runSampling(
  userId: string,
  engagementId: string,
  options: SamplingOptions,
): Promise<SamplingRun> {
  await requireEngagementAccess(userId, engagementId)
  const assessment = await auditApi.getMateriality(userId, engagementId)
  const performanceMateriality =
    assessment?.performanceMateriality ?? DEFAULT_PERFORMANCE_MATERIALITY
  const population = buildSamplePopulation(options.accountType)
  const samples = createAuditSample(
    population,
    options,
    performanceMateriality,
  )
  return auditApi.saveSamplingRun(
    userId,
    engagementId,
    options,
    samples,
    POPULATION_SIZE,
  )
}
