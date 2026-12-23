import {
  ACCOUNT_BASE_AMOUNT,
  ACCOUNT_COUNTERPARTIES,
  ACCOUNT_DOCUMENT_PROFILES,
  ACCOUNT_LABELS,
  POPULATION_SIZE,
  TIER_LABELS,
} from './constants'
import type {
  AccountType,
  DocumentType,
  PopulationRow,
  SampleRow,
  SampleTier,
  SamplingOptions,
} from './types'

function hashString(input: string): number {
  let hash = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function nextRandom(state: { value: number }): number {
  state.value = (Math.imul(state.value, 1664525) + 1013904223) >>> 0
  return state.value / 4294967296
}

function sampleDate(index: number, isWeekend: boolean): string {
  const month = (index % 12) + 1
  const day = (index % 20) + 4
  const date = new Date(Date.UTC(2025, month - 1, day))
  if (isWeekend) {
    const diff = (6 - date.getUTCDay() + 7) % 7
    date.setUTCDate(date.getUTCDate() + diff)
  }
  return date.toISOString().slice(0, 10)
}

export function buildSamplePopulation(
  accountType: AccountType,
): PopulationRow[] {
  const counterparties = ACCOUNT_COUNTERPARTIES[accountType]
  const documents = ACCOUNT_DOCUMENT_PROFILES[accountType]
  const baseAmount = ACCOUNT_BASE_AMOUNT[accountType]
  const random = { value: hashString(accountType) }
  const prefix = accountType.toUpperCase().slice(0, 3)

  // Dataset dummy deterministik: belum terhubung ke GL MotherDuck sampai BFF aktif.
  return Array.from({ length: POPULATION_SIZE }, (_, index) => {
    const ratio = nextRandom(random)
    const isRound = index % 8 === 1
    const isWeekend = index % 8 === 5
    const fraction = isRound ? 0.32 + ratio * 0.1 : 0.03 + ratio * ratio * 0.42
    const rawAmount = baseAmount * fraction
    const amount = isRound
      ? Math.round(rawAmount / 1_000_000) * 1_000_000
      : Math.round(rawAmount / 1_000) * 1_000
    const missingDocs: DocumentType[] = []
    if (index % 7 === 3) missingDocs.push(documents[index % documents.length])
    if (index % 11 === 6) {
      missingDocs.push(documents[(index + 1) % documents.length])
    }
    const counterparty = counterparties[index % counterparties.length]
    return {
      id: `${prefix}-${String(index + 1).padStart(3, '0')}`,
      date: sampleDate(index, isWeekend),
      counterparty,
      description: `${ACCOUNT_LABELS[accountType]} - ${counterparty}`,
      amount,
      missingDocs: Array.from(new Set(missingDocs)),
      isWeekend,
      isRound,
    }
  })
}

export function createAuditSample(
  population: PopulationRow[],
  options: SamplingOptions,
  performanceMateriality: number,
): SampleRow[] {
  const wantedDocs = new Set<DocumentType>(options.selectedDocTypes)
  const picked = new Set<string>()
  const result: SampleRow[] = []

  function pick(row: PopulationRow, tier: SampleTier) {
    if (picked.has(row.id)) return
    picked.add(row.id)
    const missingSelected = row.missingDocs.some((doc) => wantedDocs.has(doc))
    const hasCompleteDocs = !missingSelected
    const isAnomaly =
      row.isWeekend ||
      row.isRound ||
      row.amount >= performanceMateriality * 0.75

    const reasons = [TIER_LABELS[tier]]
    if (row.amount >= performanceMateriality) reasons.push('Di atas performance materiality')
    if (!hasCompleteDocs) reasons.push('Dokumen PBC tidak lengkap')
    if (row.isWeekend) reasons.push('Transaksi akhir pekan')
    if (row.isRound) reasons.push('Nominal bulat besar')

    result.push({
      id: row.id,
      date: row.date,
      counterparty: row.counterparty,
      description: row.description,
      amount: row.amount,
      tier,
      reasons,
      hasCompleteDocs,
      isWeekend: row.isWeekend,
      isRound: row.isRound,
      isAnomaly,
    })
  }

  for (const row of population) {
    if (row.amount >= performanceMateriality) pick(row, 1)
  }
  if (options.includeIncomplete) {
    for (const row of population) {
      if (picked.has(row.id)) continue
      if (row.missingDocs.some((doc) => wantedDocs.has(doc))) pick(row, 2)
    }
  }
  if (options.includeAnomaly) {
    for (const row of population) {
      if (picked.has(row.id)) continue
      if (
        row.isWeekend ||
        row.isRound ||
        row.amount >= performanceMateriality * 0.75
      ) {
        pick(row, 3)
      }
    }
  }
  const randomCount = Math.max(0, Math.trunc(options.randomSampleSize))
  if (randomCount > 0) {
    const remaining = population.filter((row) => !picked.has(row.id))
    const seed = hashString(
      [
        options.accountType,
        [...options.selectedDocTypes].sort().join(','),
        options.includeIncomplete,
        options.includeAnomaly,
        randomCount,
      ].join('|'),
    )
    const random = { value: seed }
    for (let index = remaining.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(nextRandom(random) * (index + 1))
      const temp = remaining[index]
      remaining[index] = remaining[swapIndex]
      remaining[swapIndex] = temp
    }
    for (const row of remaining.slice(0, randomCount)) pick(row, 4)
  }

  return result.sort((a, b) => a.tier - b.tier || b.amount - a.amount)
}
