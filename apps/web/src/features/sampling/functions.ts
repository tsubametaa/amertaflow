import { createServerFn } from '@tanstack/react-start'

import { authMiddleware } from '#/server/auth-middleware'
import {
  requireBoolean,
  requireEnum,
  requireNumber,
  requireRecord,
  requireStringArray,
  requireUuid,
} from '#/server/validators'
import {
  ACCOUNT_DOCUMENT_PROFILES,
  ACCOUNT_TYPES,
  DOCUMENT_TYPES,
  MAX_RANDOM_SAMPLE_SIZE,
} from './constants'
import type {
  AccountType,
  DocumentType,
  SamplingOptions,
  SamplingRun,
  SamplingState,
} from './types'

function parseEngagementId(input: unknown): { engagementId: string } {
  return {
    engagementId: requireUuid(
      requireRecord(input).engagementId,
      'ID penugasan',
    ),
  }
}

function parseRunInput(input: unknown): {
  engagementId: string
  options: SamplingOptions
} {
  const record = requireRecord(input)
  const engagementId = requireUuid(record.engagementId, 'ID penugasan')
  const optionsRecord = requireRecord(record.options)
  const accountType = requireEnum<AccountType>(
    optionsRecord.accountType,
    'Akun audit',
    ACCOUNT_TYPES,
  )
  const profile = ACCOUNT_DOCUMENT_PROFILES[accountType]
  const selectedDocTypes = requireStringArray(
    optionsRecord.selectedDocTypes,
    'Jenis dokumen',
    [...DOCUMENT_TYPES],
  ) as DocumentType[]
  if (selectedDocTypes.length === 0) {
    throw new Error('Pilih minimal satu jenis dokumen PBC.')
  }
  if (selectedDocTypes.some((doc) => !profile.includes(doc))) {
    throw new Error('Jenis dokumen tidak sesuai dengan profil akun.')
  }
  return {
    engagementId,
    options: {
      accountType,
      selectedDocTypes: [...new Set(selectedDocTypes)],
      includeIncomplete: requireBoolean(
        optionsRecord.includeIncomplete,
        'Prioritas dokumen tidak lengkap',
      ),
      includeAnomaly: requireBoolean(
        optionsRecord.includeAnomaly,
        'Prioritas anomali',
      ),
      randomSampleSize: requireNumber(
        optionsRecord.randomSampleSize,
        'Jumlah sampel acak',
        { integer: true, min: 0, max: MAX_RANDOM_SAMPLE_SIZE },
      ),
    },
  }
}

export const getSamplingFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(parseEngagementId)
  .handler(async ({ data, context }): Promise<SamplingState> => {
    const { getSamplingState } = await import('./server')
    return getSamplingState(context.session.user.id, data.engagementId)
  })

export const runSamplingFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(parseRunInput)
  .handler(async ({ data, context }): Promise<SamplingRun> => {
    const { runSampling } = await import('./server')
    return runSampling(
      context.session.user.id,
      data.engagementId,
      data.options,
    )
  })
