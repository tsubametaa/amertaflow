# Fitur 1 — Auth (Better Auth + Drizzle di Supabase Postgres) & BFF TanStack Start (`apps/web`)

> **Referensi Terverifikasi Context7:**
> - **TanStack Start Server Routes, `createServerFn`, & `createMiddleware`** (`/websites/tanstack_start_framework_react`)
> - **Supabase PostgreSQL + Drizzle ORM + Better Auth** (sudah terinstall di `apps/web/package.json`)

## Tujuan Fitur
Menyediakan ruang kerja web auditor di **TanStack Start (`apps/web`, port 3000)** dengan autentikasi **Better Auth**, penyimpanan relasional di **Supabase PostgreSQL via Drizzle ORM**, proteksi route memakai **`createMiddleware()`**, serta **Server API Routes (BFF)** yang aman menuju FastAPI (`apps/bot`) dan n8n.

---

## 1. Environment & Push Schema ke Supabase PostgreSQL (`apps/web`)

File **`apps/web/.env.local`** *(dibaca otomatis oleh Vite & `drizzle.config.ts`)*:
```env
# Connection string PostgreSQL dari Supabase Dashboard -> Connect (Transaction/Session Pooler)
DATABASE_URL=postgresql://postgres.your-project:your-password@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres

# Better Auth
BETTER_AUTH_SECRET=ganti-dengan-random-string-minimal-32-karakter
BETTER_AUTH_URL=http://localhost:3000

# Koneksi Internal ke FastAPI & n8n
INTERNAL_API_TOKEN=samakan-dengan-root-env
FASTAPI_BASE_URL=http://127.0.0.1:8000
N8N_VOUCHING_WEBHOOK_URL=http://127.0.0.1:5678/webhook/vouching-start
```

Push tabel Drizzle ke Supabase PostgreSQL:
```powershell
cd apps\web
bun run db:push
```

---

## 2. Tambah Tabel Audit di Drizzle Schema (`apps/web/src/db/schema.ts`)

Tabel Better Auth (`user`, `session`, `account`, `verification`) **sudah terpasang** di `apps/web/src/db/schema.ts`. Tambahkan 3 tabel audit di bawahnya (dan hapus contoh `todos` jika tidak dipakai):

```typescript
import { integer, jsonb, numeric, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const engagements = pgTable('engagements', {
  id: uuid('id').defaultRandom().primaryKey(),
  clientName: text('client_name').notNull(),
  fiscalYear: integer('fiscal_year').notNull(),
  createdBy: text('created_by')
    .notNull()
    .references(() => user.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const engagementMembers = pgTable(
  'engagement_members',
  {
    engagementId: uuid('engagement_id')
      .notNull()
      .references(() => engagements.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role').notNull(), // 'junior' | 'senior' | 'partner'
  },
  (t) => [primaryKey({ columns: [t.engagementId, t.userId] })],
)

export const vouchingWorkingPapers = pgTable('vouching_working_papers', {
  id: uuid('id').defaultRandom().primaryKey(),
  engagementId: uuid('engagement_id')
    .notNull()
    .references(() => engagements.id, { onDelete: 'cascade' }),
  sampleId: text('sample_id').notNull(),
  accountType: text('account_type').notNull(),
  selectedDocTypes: jsonb('selected_doc_types').$type<string[]>().notNull(),
  glAmount: numeric('gl_amount', { precision: 18, scale: 2 }).notNull(),
  vouchedAmount: numeric('vouched_amount', { precision: 18, scale: 2 }),
  variance: numeric('variance', { precision: 18, scale: 2 }),
  vouchingStatus: text('vouching_status').notNull(),
  driveFileUrl: text('drive_file_url'),
  miniPdfUrl: text('mini_pdf_url'),
  reviewedBy: text('reviewed_by').references(() => user.id),
  signoffStatus: text('signoff_status').default('pending').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})
```

> **Catatan Isolasi Data Klien:** Karena `apps/web` mengakses Supabase Postgres langsung lewat Drizzle (`pg` server-side), **selalu filter query berdasarkan keanggotaan `engagementMembers` (`eq(engagementMembers.userId, context.session.user.id)`)** di setiap server function/route agar auditor hanya bisa mengakses penugasan klien miliknya!

---

## 3. Auth Middleware TanStack Start (`apps/web/src/server/auth-middleware.ts`)

Mengikuti pola resmi Context7 (`/websites/tanstack_start_framework_react`):

```typescript
import { createMiddleware } from '@tanstack/react-start'
import { auth } from '#/lib/auth'

export const authMiddleware = createMiddleware().server(async ({ next, request }) => {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) {
    throw new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  return next({ context: { session } })
})
```

Contoh pemakaian di Server Function (`createServerFn`):
```typescript
import { createServerFn } from '@tanstack/react-start'
import { eq } from 'drizzle-orm'
import { db } from '#/db/index'
import { engagementMembers } from '#/db/schema'
import { authMiddleware } from '#/server/auth-middleware'

export const getMyEngagements = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    return db
      .select()
      .from(engagementMembers)
      .where(eq(engagementMembers.userId, context.session.user.id))
  })
```

---

## 4. BFF Server Routes di TanStack Start (`apps/web/src/routes/api/`)

Pola `createFileRoute` sama persis dengan `/api/auth/$.ts` yang sudah ada di repo:

1. **`src/routes/api/ai/$.ts`** — Proxy allowlist aman ke FastAPI (`apps/bot`):
   - Pasang `server: { middleware: [authMiddleware], handlers: { GET, POST } }`.
   - Allowlist path: `'account-profiles'` → `/api/v1/analytics/account-profiles`, `'sample-gl'` → `/api/v1/analytics/sample-gl`, `'vouch-bundle'` → `/api/v1/ocr/vouch-bundle`, `'verify'` → `/api/v1/integrity/verify`.
   - Sisipkan header `X-Internal-Token: process.env.INTERNAL_API_TOKEN` dari server.
2. **`src/routes/api/vouching/start.ts`** — Trigger Webhook n8n:
   - Terima `POST` JSON (`engagement_id`, `drive_folder_id`, `account_type`, `selected_doc_types`) dari tombol **"Jalankan Vouching"** di UI, lalu `fetch(process.env.N8N_VOUCHING_WEBHOOK_URL!, { method: 'POST', ... })`.
3. **`src/routes/api/webhooks/n8n.ts`** — Callback dari n8n:
   - Handler `POST` memverifikasi header `X-Internal-Token`, membaca `await request.json()`, lalu insert/update tabel `vouchingWorkingPapers` lewat Drizzle ORM (`db.insert(vouchingWorkingPapers)...`).

## Checklist Selesai Fitur 1
- [ ] `bun run db:push` sukses membuat tabel Better Auth + 3 tabel audit di Supabase Postgres.
- [ ] Login/Register lewat Better Auth (`/api/auth/$`) jalan dan `authMiddleware` memblokir request tanpa sesi.
- [ ] Server Route `/api/ai/account-profiles` berhasil meneruskan respons dari FastAPI `apps/bot`.
