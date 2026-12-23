import { auditApi } from './audit-client'

export interface EngagementAccess {
  id: string
  clientName: string
  fiscalYear: number
  role: string
  createdAt: string
}

export async function getAccessibleEngagement(
  userId: string,
  engagementId: string,
): Promise<EngagementAccess | null> {
  return auditApi.getEngagement(userId, engagementId)
}

export async function requireEngagementAccess(
  userId: string,
  engagementId: string,
): Promise<EngagementAccess> {
  const engagement = await getAccessibleEngagement(userId, engagementId)
  if (!engagement) {
    throw new Error('Penugasan tidak ditemukan atau bukan milik Anda.')
  }
  return engagement
}
