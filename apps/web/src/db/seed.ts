import { config } from 'dotenv'
import { randomUUID } from 'node:crypto'

config({ path: ['.env.local', '.env'] })

import { and, eq } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'

import { DEMO_EMAIL, DEMO_PASSWORD } from '../features/auth/constants'

async function ensureDemoUser() {
  const { db } = await import('./index')
  const { user, account } = await import('./schema')
  const existing = await db
    .select()
    .from(user)
    .where(eq(user.email, DEMO_EMAIL))
    .limit(1)
  let userId = existing[0]?.id

  if (!userId) {
    userId = randomUUID()
    await db.insert(user).values({
      id: userId,
      name: 'Auditor Demo',
      email: DEMO_EMAIL,
      emailVerified: true,
    })
  }

  const credential = await db
    .select()
    .from(account)
    .where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
    .limit(1)
  if (credential.length === 0) {
    await db.insert(account).values({
      id: randomUUID(),
      accountId: userId,
      providerId: 'credential',
      userId,
      password: await hashPassword(DEMO_PASSWORD),
    })
  }
  return userId
}

const userId = await ensureDemoUser()
console.log(`Akun demo siap di Supabase: ${userId}`)
console.log('Seed selesai (Supabase hanya tabel akun; data audit dikelola apps/bot di DuckDB).')
process.exit(0)
