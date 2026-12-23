import { createServerFn } from '@tanstack/react-start'

import { authMiddleware } from '#/server/auth-middleware'
import {
  requireEnum,
  requireRecord,
  requireUuid,
} from '#/server/validators'
import {
  BENCHMARK_OPTIONS,
  BENCHMARK_TYPES,
  MATERIALITY_MODES,
} from './constants'
import type {
  BenchmarkType,
  MaterialityAssessment,
  MaterialityDraft,
  MaterialityValues,
} from './types'

export type MaterialityCalculation =
  | { ok: true; values: MaterialityValues }
  | { ok: false; error: string }

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function toNumber(value: string): number {
  const trimmed = value.trim()
  if (!trimmed) return Number.NaN
  return Number(trimmed)
}

function resolveValues(
  draft: MaterialityDraft,
): MaterialityCalculation {
  if (draft.mode === 'manual_amount') {
    const om = toNumber(draft.overallMateriality)
    const pm = toNumber(draft.performanceMateriality)
    const ct = toNumber(draft.clearlyTrivial)
    if (![om, pm, ct].every(Number.isFinite)) {
      return { ok: false, error: 'OM, PM, dan clearly trivial wajib berupa angka.' }
    }
    return validateThresholds({
      overallMateriality: round2(om),
      performanceMateriality: round2(pm),
      clearlyTrivial: round2(ct),
    })
  }

  const option = BENCHMARK_OPTIONS.find(
    (item) => item.value === draft.benchmarkType,
  )
  if (!option) {
    return { ok: false, error: 'Benchmark yang dipilih tidak dikenal.' }
  }
  const benchmarkValue = toNumber(draft.benchmarkValue)
  const omPct = toNumber(draft.omPct)
  const pmPctOfOm = toNumber(draft.pmPctOfOm)
  const trivialPctOfOm = toNumber(draft.trivialPctOfOm)
  if (
    ![
      benchmarkValue,
      omPct,
      pmPctOfOm,
      trivialPctOfOm,
    ].every(Number.isFinite)
  ) {
    return {
      ok: false,
      error: 'Nilai benchmark dan semua persentase wajib berupa angka.',
    }
  }
  if (benchmarkValue <= 0) {
    return { ok: false, error: 'Nilai benchmark harus lebih besar dari 0.' }
  }
  if (omPct <= 0 || omPct > 100) {
    return { ok: false, error: 'Persentase OM harus di antara 0 dan 100.' }
  }
  if (pmPctOfOm <= 0 || pmPctOfOm > 100) {
    return { ok: false, error: 'Persentase PM terhadap OM harus di antara 0 dan 100.' }
  }
  if (trivialPctOfOm < 0 || trivialPctOfOm > 100) {
    return {
      ok: false,
      error: 'Persentase clearly trivial harus di antara 0 dan 100.',
    }
  }
  const om = round2((benchmarkValue * omPct) / 100)
  const pm = round2((om * pmPctOfOm) / 100)
  const ct = round2((om * trivialPctOfOm) / 100)
  return validateThresholds({
    overallMateriality: om,
    performanceMateriality: pm,
    clearlyTrivial: ct,
  })
}

function validateThresholds(
  values: MaterialityValues,
): MaterialityCalculation {
  const { overallMateriality: om, performanceMateriality: pm, clearlyTrivial: ct } =
    values
  if (om <= 0) {
    return { ok: false, error: 'Overall materiality harus lebih besar dari 0.' }
  }
  if (!(ct >= 0)) {
    return { ok: false, error: 'Clearly trivial tidak boleh negatif.' }
  }
  if (!(ct < pm && pm <= om)) {
    return {
      ok: false,
      error: 'Wajib memenuhi 0 <= clearly trivial < PM <= OM.',
    }
  }
  return { ok: true, values }
}

export function calculateMateriality(
  draft: MaterialityDraft,
): MaterialityCalculation {
  if (draft.judgmentRationale.trim().length < 10) {
    return {
      ok: false,
      error: 'Catatan judgment rationale wajib diisi minimal 10 karakter.',
    }
  }
  return resolveValues(draft)
}

export function previewMateriality(
  draft: MaterialityDraft,
): MaterialityValues | null {
  const result = resolveValues(draft)
  return result.ok ? result.values : null
}

export function draftFromAssessment(
  assessment: MaterialityAssessment,
): MaterialityDraft {
  const base = BENCHMARK_OPTIONS.find(
    (item) => item.value === assessment.benchmarkType,
  )
  return {
    mode: assessment.mode,
    overallMateriality: String(assessment.overallMateriality),
    performanceMateriality: String(assessment.performanceMateriality),
    clearlyTrivial: String(assessment.clearlyTrivial),
    benchmarkType: assessment.benchmarkType ?? 'profit_before_tax',
    benchmarkValue:
      assessment.benchmarkValue === null
        ? ''
        : String(assessment.benchmarkValue),
    omPct: String(assessment.omPct ?? base?.defaultOmPct ?? 5),
    pmPctOfOm: String(assessment.pmPctOfOm ?? 75),
    trivialPctOfOm: String(assessment.trivialPctOfOm ?? 5),
    judgmentRationale: assessment.judgmentRationale,
  }
}

function parseEngagementId(input: unknown): { engagementId: string } {
  return {
    engagementId: requireUuid(
      requireRecord(input).engagementId,
      'ID penugasan',
    ),
  }
}

function parseDraft(input: unknown): MaterialityDraft {
  const record = requireRecord(input)
  const asString = (value: unknown) =>
    typeof value === 'string' ? value : ''
  const mode = requireEnum(
    record.mode,
    'Mode materialitas',
    MATERIALITY_MODES,
  )
  const benchmarkType = requireEnum<BenchmarkType>(
    record.benchmarkType,
    'Benchmark',
    BENCHMARK_TYPES,
  )
  return {
    mode,
    overallMateriality: asString(record.overallMateriality),
    performanceMateriality: asString(record.performanceMateriality),
    clearlyTrivial: asString(record.clearlyTrivial),
    benchmarkType,
    benchmarkValue: asString(record.benchmarkValue),
    omPct: asString(record.omPct),
    pmPctOfOm: asString(record.pmPctOfOm),
    trivialPctOfOm: asString(record.trivialPctOfOm),
    judgmentRationale: asString(record.judgmentRationale),
  }
}

function parseSaveInput(input: unknown): {
  engagementId: string
  draft: MaterialityDraft
} {
  const record = requireRecord(input)
  return {
    engagementId: requireUuid(record.engagementId, 'ID penugasan'),
    draft: parseDraft(record.draft),
  }
}

export const getMaterialityFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(parseEngagementId)
  .handler(
    async ({ data, context }): Promise<MaterialityAssessment | null> => {
      const { getMaterialityAssessment } = await import('./server')
      return getMaterialityAssessment(
        context.session.user.id,
        data.engagementId,
      )
    },
  )

export const saveMaterialityFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(parseSaveInput)
  .handler(
    async ({ data, context }): Promise<MaterialityAssessment> => {
      const calculation = calculateMateriality(data.draft)
      if (!calculation.ok) throw new Error(calculation.error)
      const { saveMaterialityAssessment } = await import('./server')
      return saveMaterialityAssessment(
        context.session.user.id,
        data.engagementId,
        data.draft,
        calculation.values,
      )
    },
  )
