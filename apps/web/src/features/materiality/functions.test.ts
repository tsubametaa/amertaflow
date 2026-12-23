import { describe, expect, test } from 'bun:test'

import { DEFAULT_MATERIALITY_DRAFT } from './constants'
import { calculateMateriality, previewMateriality } from './functions'
import type { MaterialityDraft } from './types'

const base: MaterialityDraft = {
  ...DEFAULT_MATERIALITY_DRAFT,
  judgmentRationale: 'OM ditetapkan dari benchmark pendapatan audit.',
}

describe('calculateMateriality', () => {
  test('menerima input manual yang memenuhi 0 <= CT < PM <= OM', () => {
    const result = calculateMateriality(base)
    expect(result).toEqual({
      ok: true,
      values: {
        overallMateriality: 100000000,
        performanceMateriality: 50000000,
        clearlyTrivial: 3000000,
      },
    })
  })

  test('menolak urutan ambang yang salah', () => {
    const result = calculateMateriality({
      ...base,
      performanceMateriality: '150000000',
    })
    expect(result.ok).toBe(false)
  })

  test('menghitung benchmark sesuai pembulatan dua desimal', () => {
    const result = calculateMateriality({
      ...base,
      mode: 'benchmark_calculator',
      benchmarkType: 'total_revenue',
      benchmarkValue: '425000000000',
      omPct: '1',
      pmPctOfOm: '75',
      trivialPctOfOm: '5',
    })
    expect(result).toEqual({
      ok: true,
      values: {
        overallMateriality: 4250000000,
        performanceMateriality: 3187500000,
        clearlyTrivial: 212500000,
      },
    })
  })

  test('menolak rationale kosong saat simpan', () => {
    const result = calculateMateriality({ ...base, judgmentRationale: 'singkat' })
    expect(result.ok).toBe(false)
  })

  test('preview tetap menghitung tanpa rationale', () => {
    expect(
      previewMateriality({ ...base, judgmentRationale: '' })?.overallMateriality,
    ).toBe(100000000)
  })
})
