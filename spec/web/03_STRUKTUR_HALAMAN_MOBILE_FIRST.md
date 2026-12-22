# [WEB] Struktur Modular (Feature Barrel), Komposisi shadcn & 5 Layar Mobile-First

> **Target Kode:** `apps/web/src/features/` & `apps/web/src/routes/`
> **Referensi Terverifikasi Context7:** TanStack Start (`/websites/tanstack_start_framework_react`) & shadcn/ui (`/websites/ui_shadcn`)
> **Aturan Keras:** Tiap file <= 300 baris, spacing 8/16/24, tombol `h-12` (48px), jarak tombol `gap-2` (8px), 4 UI states wajib.

## 1. Pola Pemisahan per Fitur & 1 Import di Page

Sesuai file-based routing TanStack Start, semua kode non-route diletakkan di luar `src/routes/` yaitu di **`src/features/<nama-fitur>/`**. Setiap fitur wajib memisahkan `components`, `const`, `interface`, `logic`, dan `function`, lalu diekspor lewat **1 barrel `index.ts`**:

```text
apps/web/src/
├── components/
│   ├── ui/                             # Komponen shadcn/ui (Radix, termasuk sidebar.tsx)
│   └── layout/                         # AppShell.tsx, AppSidebar.tsx, MobileBottomNav.tsx, ThemeToggle.tsx
├── features/
│   ├── engagements/                    # Pola sama untuk materiality/, sampling/, vouching/
│   │   ├── components/                 # Sub-komponen UI shadcn (<= 300 baris/file)
│   │   ├── constants.ts                # Semua const (opsi, label, default)
│   │   ├── types.ts                    # Semua interface & type TypeScript
│   │   ├── logic.ts                    # Custom React hooks & state UI
│   │   ├── functions.ts                # Pure helper & createServerFn wrappers (aman di client)
│   │   ├── server.ts                   # Opsional: helper DB/Drizzle server-only (JANGAN masuk index.ts)
│   │   └── index.ts                    # Barrel tunggal yang menanggung isi fitur
│   ├── materiality/
│   ├── sampling/
│   └── vouching/
└── routes/
    ├── __root.tsx
    ├── login.tsx                       # Tipis (<= 80 baris), 1 import dari #/features/auth
    ├── index.tsx
    └── engagements/
        ├── index.tsx                   # 1 import dari #/features/engagements
        └── $engagementId/
            ├── materiality.tsx         # 1 import dari #/features/materiality
            ├── sampling.tsx            # 1 import dari #/features/sampling
            └── vouching.tsx            # 1 import dari #/features/vouching
```

### Contoh 1 Import di File Page (`src/routes/engagements/$engagementId/materiality.tsx`)

```tsx
import { createFileRoute } from '@tanstack/react-router'
import {
  BENCHMARK_OPTIONS,
  MaterialityForm,
  MaterialitySummary,
  calculateMateriality,
  useMaterialityState,
  type MaterialityDraft,
} from '#/features/materiality'
```

> **Peringatan Bundling TanStack Start (Context7 `server-functions`):**
> Pisahkan query DB/Drizzle murni di `server.ts` dan panggil hanya dari dalam `createServerFn` di `functions.ts`. **Jangan pernah re-export `server.ts` di `index.ts`** agar Vite tidak membundel modul Node/Postgres (`pg`) ke browser.

---

## 2. Hierarki Komposisi shadcn/ui (Mobile-First)

Ikuti susunan komponen resmi dari docs shadcn/ui (`/websites/ui_shadcn`):

### Navigasi Responsif (Mobile: Bottom Nav | Tablet/Laptop/Desktop: Sidebar)

- **Mobile (`< 768px`, tanpa sidebar dan tanpa drawer `Sheet`):**
  - Top bar ringkas: `h-16 px-4 border-b bg-card flex items-center justify-between md:hidden` (kiri: judul halaman/penugasan aktif; kanan: `ThemeToggle` & tombol **Keluar**, masing-masing `size-12`, jarak `gap-2`).
  - Bottom Navigation (`MobileBottomNav.tsx`): `fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden`.
  - Isi: `nav` dengan `grid grid-cols-4 gap-2 p-2` untuk 4 menu utama (tinggi tiap tab `min-h-12`, ikon `size-5`, label `text-xs font-medium`, aktif `text-primary` + `aria-current="page"`): **Penugasan**, **Materialitas**, **Sampling**, **Vouching**.
  - Aturan R-24 (tanpa link mati): saat belum ada `$engagementId` aktif (di `/engagements`), jangan tampilkan link **Materialitas/Sampling/Vouching** yang belum punya tujuan.
  - Konten utama wajib beri ruang bawah `pb-24 md:pb-6` agar item terbawah tidak tertutup bottom nav.
- **Tablet, Laptop & Desktop (`>= 768px`, shadcn `Sidebar` resmi):**
  - Bungkus dengan `SidebarProvider` (`defaultOpen` atau terkontrol, shortcut bawaan `Ctrl+B` / `Cmd+B` untuk toggle).
  - Susunan: `Sidebar (collapsible="icon", variant="inset")` > `SidebarHeader` (nama penugasan aktif) + `SidebarContent` (`SidebarGroup > SidebarMenu > SidebarMenuItem > SidebarMenuButton asChild isActive`) + `SidebarFooter` (`ThemeToggle`, tombol **Keluar**) + `SidebarRail`.
  - Konten utama di dalam `SidebarInset`: header `h-16 px-6 border-b flex items-center gap-2` berisi `SidebarTrigger` (hanya tampil `hidden md:inline-flex`) + judul halaman; diikuti `main` `mx-auto w-full max-w-6xl p-6 space-y-6`.
  - Karena shadcn `Sidebar` default-nya membuka `Sheet` saat `isMobile` (`< 768px`), sembunyikan `SidebarTrigger` di mobile dan render `AppSidebar` hanya untuk `>= 768px` (mis. guard `className="hidden md:flex"` dan jangan panggil `setOpenMobile`).
- **Tab + Card (`materiality` & `vouching`)**:
  - `Tabs > TabsList > TabsTrigger (h-12)` + `TabsContent > Card (p-4 md:p-6) > CardHeader (CardTitle, CardDescription) + CardContent`.
- **Tabel Responsif (`sampling` & `vouching`)**:
  - Mobile (`< 768px`): daftar `Card` ringkas (`p-4 space-y-2`), nol scroll horizontal paksa.
  - Desktop (`>= 768px`): `Table > TableHeader > TableRow > TableHead` + `TableBody > TableRow > TableCell` + `TableFooter` (kolom nominal wajib `text-right tabular-nums`).

---

## 3. Ringkasan 5 Layar Utama

1. **Login (`/login`)**: 1 `Card` terpusat (`max-w-md p-6 space-y-6`), input `email`/`password` `h-12`, CTA **"Masuk ke Ruang Audit"** (`h-12 w-full`), `Alert` error state.
2. **Penugasan (`/engagements`)**: `grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3`, tombol **"Buat Penugasan"** (`h-12`) membuka `Dialog`.
3. **Materialitas SA 320 (`/engagements/$id/materiality`)**: `Tabs` 2 mode (**Input Manual** vs **Kalkulator Benchmark**), 3 ringkasan `OM`, `PM`, `Clearly Trivial` (`tabular-nums`), catatan *judgment rationale*, tombol **"Simpan Materialitas"** (`h-12`).
4. **Sampling SA 315/530 (`/engagements/$id/sampling`)**: `Select` akun -> `Checkbox` dokumen (`min-h-12`) dari `GET /api/ai/account-profiles`, `Switch` prioritas (**Dokumen Tidak Lengkap** & **Anomali**), input jumlah kecil sampel acak (`default: 5`), tombol **"Jalankan Otomasi Sampling"** (`h-12`), hasil PBC dengan `Badge` alasan terpilih.
5. **Vouching & KKA SA 500/230 (`/engagements/$id/vouching`)**: tombol **"Jalankan Vouching (n8n)"** (`h-12`), `Tabs` 4 status (**Cocok**, **Selisih**, **Dokumen Kurang**, **Belum Tercatat**), kolom KKA dinamis hanya untuk dokumen yang dicentang, klik baris membuka `Sheet` kanan (`w-full sm:max-w-xl p-6 space-y-6`) berisi perbandingan angka, link **Mini-PDF**, dan 2 tombol aksi (`gap-2`, `h-12`): **"Setujui (Sign-off)"** & **"Tandai Exception"**.

---

## 4. Checklist Verifikasi (shadcn Audit + ANTISLOP)

- [ ] Setiap file di `features/` dan `routes/` <= 300 baris; tiap page hanya punya 1 import fitur dari `#/features/<nama>`.
- [ ] `server.ts` tidak pernah diekspor lewat `index.ts`.
- [ ] Hanya skala spacing `8 / 16 / 24` (`2 / 4 / 6`), tombol `h-12` + `gap-2`, font `Plus Jakarta Sans`, warna 60-30-10 WCAG AA.
- [ ] Mobile (`360px`) memakai bottom navigation (`min-h-12` per tab) tanpa sidebar/drawer dan tanpa konten tertutup (`pb-24`); tablet/laptop/desktop (`>= 768px`) memakai shadcn `Sidebar`.
- [ ] 4 UI states (Empty, Loading `Skeleton`, Error `Alert`, Populated), keyboard (`Tab`/`Enter`/`Escape`/`Ctrl+B`), dan viewport `360px` bebas overflow.
- [ ] `cd apps\web; bun run build` lulus tanpa error TypeScript maupun lint.
