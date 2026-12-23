export interface EngagementSummary {
  id: string
  clientName: string
  fiscalYear: number
  role: string
  createdAt: string
  materialitySaved: boolean
  samplingRunCount: number
  vouchingPaperCount: number
}

export interface CreateEngagementInput {
  clientName: string
  fiscalYear: number
}
