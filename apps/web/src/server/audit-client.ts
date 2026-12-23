import type { CreateEngagementInput, EngagementSummary } from '#/features/engagements/types'
import type {
  MaterialityAssessment,
  MaterialityMode,
} from '#/features/materiality/types'
import type {
  AccountType,
  DocumentType,
  SampleRow,
  SamplingOptions,
  SamplingRun,
  SamplingState,
} from '#/features/sampling/types'
import type {
  VouchingAction,
  VouchingPaper,
  VouchingState,
  VouchingStatus,
} from '#/features/vouching/types'
import type { EngagementAccess } from './access'

const FALLBACK_BASE_URL = 'http://127.0.0.1:8000'

class AuditApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'AuditApiError'
    this.status = status
  }
}

function apiConfig() {
  return {
    baseUrl: (process.env.FASTAPI_BASE_URL ?? FALLBACK_BASE_URL).replace(/\/$/, ''),
    token: process.env.INTERNAL_API_TOKEN ?? '',
  }
}

async function requestAudit<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const { baseUrl, token } = apiConfig()
  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Token': token,
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(15000),
    })
  } catch {
    throw new AuditApiError(
      `Layanan data audit (apps/bot) tidak dapat dihubungi di ${baseUrl}.`,
      503,
    )
  }
  if (!response.ok) {
    let detail = `Layanan data audit mengembalikan status ${response.status}.`
    try {
      const payload = (await response.json()) as { detail?: unknown }
      if (typeof payload.detail === 'string' && payload.detail.length > 0) {
        detail = payload.detail
      }
    } catch {
      // Pakai pesan status bawaan bila respons bukan JSON.
    }
    throw new AuditApiError(detail, response.status)
  }
  return (await response.json()) as T
}

function queryUser(userId: string): string {
  return `user_id=${encodeURIComponent(userId)}`
}

interface MaterialityApiPayload {
  mode: MaterialityMode
  benchmarkType: string | null
  benchmarkValue: number | null
  omPct: number | null
  pmPctOfOm: number | null
  trivialPctOfOm: number | null
  overallMateriality: number
  performanceMateriality: number
  clearlyTrivial: number
  judgmentRationale: string
}

interface VouchingPaperDraft {
  sampleId: string
  counterparty: string
  transactionDate: string
  accountType: AccountType
  selectedDocTypes: DocumentType[]
  glAmount: number
  vouchedAmount: number | null
  variance: number | null
  vouchingStatus: VouchingStatus
  driveFileUrl: string | null
  miniPdfUrl: string | null
}

const auditApi = {
  listEngagements(userId: string): Promise<EngagementSummary[]> {
    return requestAudit(`/api/v1/audit/engagements?${queryUser(userId)}`)
  },

  createEngagement(
    userId: string,
    input: CreateEngagementInput,
    role: 'junior' | 'senior' | 'partner' = 'senior',
  ): Promise<EngagementSummary> {
    return requestAudit('/api/v1/audit/engagements', {
      method: 'POST',
      body: {
        user_id: userId,
        client_name: input.clientName,
        fiscal_year: input.fiscalYear,
        role,
      },
    })
  },

  async getEngagement(
    userId: string,
    engagementId: string,
  ): Promise<EngagementAccess | null> {
    try {
      return await requestAudit(
        `/api/v1/audit/engagements/${engagementId}?${queryUser(userId)}`,
      )
    } catch (error) {
      if (error instanceof AuditApiError && error.status === 404) return null
      throw error
    }
  },

  getMateriality(
    userId: string,
    engagementId: string,
  ): Promise<MaterialityAssessment | null> {
    return requestAudit(
      `/api/v1/audit/engagements/${engagementId}/materiality?${queryUser(userId)}`,
    )
  },

  saveMateriality(
    userId: string,
    engagementId: string,
    payload: MaterialityApiPayload,
  ): Promise<MaterialityAssessment> {
    return requestAudit(
      `/api/v1/audit/engagements/${engagementId}/materiality`,
      {
        method: 'PUT',
        body: {
          user_id: userId,
          mode: payload.mode,
          benchmark_type: payload.benchmarkType,
          benchmark_value: payload.benchmarkValue,
          om_pct: payload.omPct,
          pm_pct_of_om: payload.pmPctOfOm,
          trivial_pct_of_om: payload.trivialPctOfOm,
          overall_materiality: payload.overallMateriality,
          performance_materiality: payload.performanceMateriality,
          clearly_trivial: payload.clearlyTrivial,
          judgment_rationale: payload.judgmentRationale,
        },
      },
    )
  },

  getSamplingState(
    userId: string,
    engagementId: string,
  ): Promise<SamplingState> {
    return requestAudit(
      `/api/v1/audit/engagements/${engagementId}/sampling?${queryUser(userId)}`,
    )
  },

  saveSamplingRun(
    userId: string,
    engagementId: string,
    options: SamplingOptions,
    samples: SampleRow[],
    populationCount: number,
  ): Promise<SamplingRun> {
    return requestAudit(`/api/v1/audit/engagements/${engagementId}/sampling`, {
      method: 'POST',
      body: {
        user_id: userId,
        options: {
          account_type: options.accountType,
          selected_doc_types: options.selectedDocTypes,
          include_incomplete: options.includeIncomplete,
          include_anomaly: options.includeAnomaly,
          random_sample_size: options.randomSampleSize,
        },
        samples,
        population_count: populationCount,
      },
    })
  },

  getVouchingState(
    userId: string,
    engagementId: string,
  ): Promise<VouchingState> {
    return requestAudit(
      `/api/v1/audit/engagements/${engagementId}/vouching?${queryUser(userId)}`,
    )
  },

  syncVouchingPapers(
    userId: string,
    engagementId: string,
    papers: VouchingPaperDraft[],
  ): Promise<{ papers: VouchingPaper[]; createdCount: number }> {
    return requestAudit(
      `/api/v1/audit/engagements/${engagementId}/vouching/sync`,
      {
        method: 'POST',
        body: {
          user_id: userId,
          papers: papers.map((paper) => ({
            sample_id: paper.sampleId,
            counterparty: paper.counterparty,
            transaction_date: paper.transactionDate,
            account_type: paper.accountType,
            selected_doc_types: paper.selectedDocTypes,
            gl_amount: paper.glAmount,
            vouched_amount: paper.vouchedAmount,
            variance: paper.variance,
            vouching_status: paper.vouchingStatus,
            drive_file_url: paper.driveFileUrl,
            mini_pdf_url: paper.miniPdfUrl,
          })),
        },
      },
    )
  },

  applyVouchingAction(
    userId: string,
    engagementId: string,
    paperId: string,
    action: VouchingAction,
  ): Promise<VouchingPaper> {
    return requestAudit(
      `/api/v1/audit/engagements/${encodeURIComponent(engagementId)}/vouching/${encodeURIComponent(paperId)}/action`,
      {
        method: 'POST',
        body: { user_id: userId, action },
      },
    )
  },

  async getMiniPdfData(
    userId: string,
    engagementId: string,
    sampleId: string,
  ): Promise<
    | { clientName: string; fiscalYear: number; paper: VouchingPaper }
    | null
  > {
    try {
      return await requestAudit(
        `/api/v1/audit/engagements/${encodeURIComponent(engagementId)}/vouching/${encodeURIComponent(sampleId)}/mini-pdf?${queryUser(userId)}`,
      )
    } catch (error) {
      if (error instanceof AuditApiError && error.status === 404) return null
      throw error
    }
  },
}

export { auditApi }
