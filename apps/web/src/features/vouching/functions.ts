import { createServerFn } from '@tanstack/react-start'

import { authMiddleware } from '#/server/auth-middleware'
import {
  requireEnum,
  requireRecord,
  requireUuid,
} from '#/server/validators'
import type { VouchingAction, VouchingPaper, VouchingState } from './types'

function parseEngagementId(input: unknown): { engagementId: string } {
  return {
    engagementId: requireUuid(
      requireRecord(input).engagementId,
      'ID penugasan',
    ),
  }
}

function parseActionInput(input: unknown): {
  engagementId: string
  paperId: string
  action: VouchingAction
} {
  const record = requireRecord(input)
  return {
    engagementId: requireUuid(record.engagementId, 'ID penugasan'),
    paperId: requireUuid(record.paperId, 'ID kertas kerja'),
    action: requireEnum<VouchingAction>(
      record.action,
      'Aksi kertas kerja',
      ['signoff', 'exception'],
    ),
  }
}

export const getVouchingFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(parseEngagementId)
  .handler(async ({ data, context }): Promise<VouchingState> => {
    const { getVouchingState } = await import('./server')
    return getVouchingState(context.session.user.id, data.engagementId)
  })

export const startVouchingFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(parseEngagementId)
  .handler(
    async ({
      data,
      context,
    }): Promise<{ papers: VouchingPaper[]; createdCount: number }> => {
      const { startVouching } = await import('./server')
      return startVouching(context.session.user.id, data.engagementId)
    },
  )

export const applyVouchingActionFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(parseActionInput)
  .handler(async ({ data, context }): Promise<VouchingPaper> => {
    const { applyVouchingAction } = await import('./server')
    return applyVouchingAction(
      context.session.user.id,
      data.engagementId,
      data.paperId,
      data.action,
    )
  })
