import { auditApi } from '#/server/audit-client'
import type { CreateEngagementInput, EngagementSummary } from './types'

export async function listEngagementsForUser(
  userId: string,
): Promise<EngagementSummary[]> {
  return auditApi.listEngagements(userId)
}

export async function createEngagementForUser(
  userId: string,
  input: CreateEngagementInput,
): Promise<EngagementSummary> {
  return auditApi.createEngagement(userId, input)
}
