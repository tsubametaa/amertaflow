# [WEB] Auth (Better Auth + Drizzle di Supabase Postgres) & BFF TanStack Start

> **Target Folder Kode:** `apps/web`
> **Referensi Terverifikasi Context7:**
> - **TanStack Start Server Routes, `createServerFn`, & `createMiddleware`** (`/websites/tanstack_start_framework_react`)
> - **Supabase PostgreSQL + Drizzle ORM + Better Auth** (terinstall di `apps/web/package.json`)

## Tujuan Modul Auth & BFF
Menyediakan autentikasi **Better Auth**, penyimpanan relasional di **Supabase PostgreSQL via Drizzle ORM**, proteksi sesi memakai **`createMiddleware()`**, serta **BFF Server Routes** penghubung ke FastAPI (`apps/bot`) dan n8n.
*(Untuk standar UI, spacing 8/16/24, warna 60-30-10, dan struktur layar mobile-first, lihat `00_STANDAR_KODE_DAN_UI.md`, `02_DESIGN_SYSTEM_SHADCN.md`, dan `03_STRUKTUR_HALAMAN_MOBILE_FIRST.md`.)*

---

## 1. Environment & Push Schema ke Supabase PostgreSQL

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

Tabel Better Auth (`user`, `session`, `account`, `verification`) **sudah ada** di `apps/web/src/db/schema.ts`. Tambahkan 3 tabel audit berikut:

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

> **Isolasi Data Klien:** Selalu filter query berdasarkan keanggotaan `engagementMembers` (`eq(engagementMembers.userId, context.session.user.id)`) di setiap server function/route agar auditor hanya bisa mengakses penugasan klien miliknya.

---

## 3. Auth Middleware TanStack Start (`apps/web/src/server/auth-middleware.ts`)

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

---

## 4. BFF Server Routes (`apps/web/src/routes/api/`)

Pola `createFileRoute` sama seperti `src/routes/api/auth/$.ts`:
1. **`src/routes/api/ai/$.ts`**: proxy allowlist aman ke FastAPI `apps/bot` (`account-profiles`, `sample-gl`, `vouch-bundle`, `verify`) dengan `authMiddleware` + header server-side `X-Internal-Token`.
2. **`src/routes/api/vouching/start.ts`**: trigger Webhook n8n (`engagement_id`, `drive_folder_id`, `account_type`, `selected_doc_types`).
3. **`src/routes/api/webhooks/n8n.ts`**: terima callback JSON hasil vouching dari n8n (`await request.json()`), cek `X-Internal-Token`, lalu upsert ke `vouchingWorkingPapers` via Drizzle.

## Checklist Selesai Modul Web
- [ ] `bun run db:push` sukses membuat tabel Better Auth + 3 tabel audit di Supabase Postgres.
- [ ] Login/Register lewat `/api/auth/$` jalan & `authMiddleware` memblokir akses tanpa sesi.
- [ ] Server Route `/api/ai/account-profiles` berhasil mengambil profil akun dari `apps/bot`.
