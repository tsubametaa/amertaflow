import { createServerFn } from '@tanstack/react-start'

import { authMiddleware } from '#/server/auth-middleware'
import {
  requireNumber,
  requireRecord,
  requireText,
  requireUuid,
} from '#/server/validators'
import type { EngagementAccess } from '#/server/access'
import type { CreateEngagementInput, EngagementSummary } from './types'

function parseEngagementId(input: unknown): { engagementId: string } {
  return {
    engagementId: requireUuid(
      requireRecord(input).engagementId,
      'ID penugasan',
    ),
  }
}

function parseCreateInput(input: unknown): CreateEngagementInput {
  const record = requireRecord(input)
  return {
    clientName: requireText(record.clientName, 'Nama klien', 2, 120),
    fiscalYear: requireNumber(record.fiscalYear, 'Tahun buku', {
      integer: true,
      min: 2000,
      max: 2100,
    }),
  }
}

export const listEngagementsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<EngagementSummary[]> => {
    const { listEngagementsForUser } = await import('./server')
    return listEngagementsForUser(context.session.user.id)
  })

export const createEngagementFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(parseCreateInput)
  .handler(async ({ data, context }): Promise<EngagementSummary> => {
    const { createEngagementForUser } = await import('./server')
    return createEngagementForUser(context.session.user.id, data)
  })

export const getEngagementFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(parseEngagementId)
  .handler(async ({ data, context }): Promise<EngagementAccess | null> => {
    const { getAccessibleEngagement } = await import('#/server/access')
    return getAccessibleEngagement(context.session.user.id, data.engagementId)
  })
