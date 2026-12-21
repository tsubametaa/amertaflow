# Fitur 1 — Auth Auditor (Supabase), RLS & Dashboard BFF (`apps/web`)

> **Referensi Terverifikasi Context7:**
> - **Supabase Auth + SSR & RLS** (`/websites/supabase_guides`)
> - **Next.js App Router BFF & Route Handlers** (`/vercel/next.js`)

## Tujuan Fitur
Menyediakan ruang kerja web auditor di **Next.js 16 (`apps/web`)** lengkap dengan login berbasis role (`junior`, `senior`, `partner`), isolasi data antar-klien menggunakan **Row Level Security (RLS)** di Supabase PostgreSQL, serta **Backend-for-Frontend (BFF) Route Handlers** yang aman menuju FastAPI (`apps/bot`) dan n8n.

---

## 1. Instalasi & Environment (`apps/web`)

```powershell
cd apps\web
bun add @supabase/supabase-js @supabase/ssr
```

Buat file **`apps/web/.env.local`**:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
INTERNAL_API_TOKEN=samakan-dengan-root-env
FASTAPI_BASE_URL=http://127.0.0.1:8000
N8N_VOUCHING_WEBHOOK_URL=http://127.0.0.1:5678/webhook/vouching-start
```

---

## 2. Setup Supabase Auth di Next.js 16 (`src/` folder)

> **Gotcha Penting Next.js 16 (Context7 `/websites/supabase_guides`):**  
> Di Next.js 16, file penyegar sesi (*session refresh*) bernama **`src/proxy.ts`** dengan fungsi **`export async function proxy(request: NextRequest)`** — **BUKAN** `middleware.ts`!

File yang perlu dibuat di `apps/web/src/`:

1. **`src/lib/supabase/client.ts`** — Client Component helper memakai `createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!)`.
2. **`src/lib/supabase/server.ts`** — Server Component / Route Handler helper memakai `createServerClient` + `await cookies()` dengan pola wajib **`getAll()` dan `setAll()`**.
3. **`src/proxy.ts`** — Refresh session otomatis di setiap request + wajib memanggil **`await supabase.auth.getUser()`** (jangan hanya `getSession()`) lalu redirect user belum login ke `/login` (kecuali `/login` & `/auth`).

---

## 3. Schema PostgreSQL & Row Level Security (RLS) di Supabase

Jalankan di **Supabase SQL Editor** untuk mengisolasi data setiap penugasan audit (*engagement*) agar auditor tidak bisa mengakses data klien di luar penugasannya (Context7 `/websites/supabase_guides` — selalu gunakan `enable row level security` + `(select auth.uid())` + *security definer* helper di schema `private` untuk menghindari rekursi RLS):

```sql
create schema if not exists private;

create table if not exists public.engagements (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  fiscal_year int not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz default now()
);

create table if not exists public.engagement_members (
  engagement_id uuid not null references public.engagements(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('junior', 'senior', 'partner')),
  primary key (engagement_id, user_id)
);

create table if not exists public.vouching_working_papers (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references public.engagements(id) on delete cascade,
  sample_id text not null,
  account_type text not null,
  selected_doc_types jsonb not null,
  gl_amount numeric(18,2) not null,
  vouched_amount numeric(18,2),
  variance numeric(18,2),
  vouching_status text not null,
  drive_file_url text,
  mini_pdf_url text,
  reviewed_by uuid references auth.users(id),
  signoff_status text default 'pending',
  updated_at timestamptz default now()
);

create or replace function private.get_engagement_role(eng_id uuid, uid uuid)
returns text
set search_path = ''
as $$
  select role from public.engagement_members
  where engagement_id = $1 and user_id = $2;
$$ language sql security definer;

alter table public.engagements enable row level security;
alter table public.engagement_members enable row level security;
alter table public.vouching_working_papers enable row level security;

create policy "Members can view assigned engagements"
  on public.engagements for select to authenticated
  using (private.get_engagement_role(id, (select auth.uid())) is not null);

create policy "Members can view and update working papers"
  on public.vouching_working_papers for all to authenticated
  using (private.get_engagement_role(engagement_id, (select auth.uid())) is not null)
  with check (private.get_engagement_role(engagement_id, (select auth.uid())) is not null);
```

---

## 4. BFF Route Handlers di Next.js (`apps/web/src/app/api/`)

Ikuti pola resmi **Backend-for-Frontend** dari Context7 (`/vercel/next.js` — `backend-for-frontend.mdx` & `route.mdx`):
1. **`src/app/api/ai/[...slug]/route.ts`**:
   - Cek user login lewat `supabase.auth.getUser()` terlebih dahulu.
   - Gunakan `Map` allowlist (cegah SSRF / path traversal):
     - `'account-profiles'` → `/api/v1/analytics/account-profiles`
     - `'sample-gl'` → `/api/v1/analytics/sample-gl`
     - `'vouch-bundle'` → `/api/v1/ocr/vouch-bundle`
     - `'verify'` → `/api/v1/integrity/verify`
   - Tambahkan header `X-Internal-Token: process.env.INTERNAL_API_TOKEN` dari server.
2. **`src/app/api/vouching/start/route.ts`**:
   - Menerima `POST` JSON (`engagement_id`, `drive_folder_id`, `account_type`, `selected_doc_types`) dari tombol **"Jalankan Vouching"** di UI, lalu meneruskannya ke `process.env.N8N_VOUCHING_WEBHOOK_URL` *(jangan pernah mengirim file PDF 46 MB lewat webhook ini!)*.
3. **`src/app/api/webhooks/n8n/route.ts`**:
   - Menerima `POST` callback JSON dari n8n (`await request.json()`), memverifikasi `X-Internal-Token`, lalu upsert hasil ke tabel `vouching_working_papers` di Supabase.

## Checklist Selesai Fitur 1
- [ ] User bisa login/logout di `/login` dan terlindungi oleh `src/proxy.ts`.
- [ ] Tabel `engagements`, `engagement_members`, & `vouching_working_papers` aktif dengan RLS.
- [ ] BFF `/api/ai/account-profiles` berhasil mengembalikan daftar akun & dokumen dari FastAPI `apps/bot`.
