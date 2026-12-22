# [WEB] Design System Mobile-First (Standar shadcn/ui Tailwind v4)

> **Target Kode:** `apps/web/src/styles.css`, `apps/web/components.json`, `apps/web/src/components/ui/`
> **Referensi Terverifikasi:** shadcn MCP (`get_add_command_for_items`, `get_audit_checklist`) & Context7 (`/websites/ui_shadcn`)

## 1. Lima Aturan Spacing (Strict 8px Scale)

Semua layout dibangun **mobile-first** (`base` 360px, `md:` 768px, `lg:` 1280px). Hanya 3 angka spacing yang boleh dipakai: **8, 16, 24**.

| Aturan | Nilai | Class Tailwind Wajib | Dilarang |
| :--- | :--- | :--- | :--- |
| **01. Satu skala** | `8px`, `16px`, `24px` | `2`, `4`, `6` | Angka random (`3`, `5`, `7`, `9`, `10`, `14`) |
| **02. Kelompokin** | `8px` dalam grup, `24px` antar grup | `gap-2` / `space-y-2` (dalam), `gap-6` / `space-y-6` (antar) | Jarak seragam tanpa pengelompokan |
| **03. Satu margin** | Garis kiri-kanan seragam | `mx-auto w-full max-w-6xl px-4 md:px-6` | Margin beda-beda tiap section |
| **04. Padding rata** | 4 sisi card identik | `p-4` (padat/mobile) atau `p-6` (card utama) | `px-6 py-3` atau sisi tidak simetris |
| **05. Ruang jempol** | Tombol tinggi `48px`, jarak `8px` | `h-12 min-h-12` di tombol/input, wrapper `gap-2` | Tombol kecil (`h-8`/`h-9`) di aksi utama |

---

## 2. Tipografi: Plus Jakarta Sans

Alasan pemilihan (R-31): bentuk geometris bersih dan keterbacaan angka tinggi untuk nominal Rupiah serta tabel Kertas Kerja Audit.

```powershell
cd apps\web
bun add @fontsource-variable/plus-jakarta-sans
```

Hierarki tipografi:
- **Judul Halaman (`h1`)**: `text-2xl font-semibold tracking-tight` (24px)
- **Judul Section (`h2`)**: `text-lg font-semibold` (18px)
- **Judul Card / Label (`h3`)**: `text-base font-medium` (16px)
- **Teks Isi**: `text-sm leading-6` (14px)
- **Meta / Keterangan**: `text-xs text-muted-foreground` (12px)
- **Angka Keuangan (Rp / Variance / Skor)**: wajib `tabular-nums font-medium` agar digit sejajar vertikal.

---

## 3. Warna 60-30-10 & Token CSS Resmi shadcn/ui (`oklch`)

Ganti seluruh isi CSS starter di `apps/web/src/styles.css` (hapus radial gradient, grid `body::after`, `.island-shell` blur, dan font lama) dengan token resmi shadcn/ui Tailwind v4 (`oklch` untuk konsistensi kontras **WCAG AA >= 4.5:1** di light & dark mode):

- **60% Dominant (Permukaan)**: `--background`, `--card`, `--sidebar`
- **30% Secondary (Struktur & Teks)**: `--foreground`, `--secondary`, `--muted`, `--muted-foreground`, `--border`
- **10% Accent (CTA & Status Audit)**: `--primary` (Audit Navy) + semantic status fungsional (`--success`, `--warning`, `--destructive`, `--info`)

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "@fontsource-variable/plus-jakarta-sans";

@custom-variant dark (&:is(.dark *));

:root {
  --radius: 0.5rem;
  --background: oklch(0.984 0.003 247.858);
  --foreground: oklch(0.129 0.042 264.695);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.129 0.042 264.695);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.129 0.042 264.695);
  --primary: oklch(0.305 0.095 256.8);
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.968 0.007 247.896);
  --secondary-foreground: oklch(0.208 0.042 265.755);
  --muted: oklch(0.968 0.007 247.896);
  --muted-foreground: oklch(0.446 0.043 257.281);
  --accent: oklch(0.929 0.013 255.508);
  --accent-foreground: oklch(0.208 0.042 265.755);
  --destructive: oklch(0.505 0.213 27.518);
  --destructive-foreground: oklch(0.985 0 0);
  --success: oklch(0.527 0.154 150.069);
  --success-foreground: oklch(0.985 0 0);
  --warning: oklch(0.555 0.163 48.998);
  --warning-foreground: oklch(0.985 0 0);
  --info: oklch(0.488 0.243 264.376);
  --info-foreground: oklch(0.985 0 0);
  --border: oklch(0.869 0.022 252.894);
  --input: oklch(0.869 0.022 252.894);
  --ring: oklch(0.305 0.095 256.8);
  --chart-1: oklch(0.305 0.095 256.8);
  --chart-2: oklch(0.527 0.154 150.069);
  --chart-3: oklch(0.555 0.163 48.998);
  --chart-4: oklch(0.505 0.213 27.518);
  --chart-5: oklch(0.488 0.243 264.376);
  --sidebar: oklch(1 0 0);
  --sidebar-foreground: oklch(0.129 0.042 264.695);
  --sidebar-primary: oklch(0.305 0.095 256.8);
  --sidebar-primary-foreground: oklch(0.985 0 0);
  --sidebar-accent: oklch(0.968 0.007 247.896);
  --sidebar-accent-foreground: oklch(0.208 0.042 265.755);
  --sidebar-border: oklch(0.869 0.022 252.894);
  --sidebar-ring: oklch(0.305 0.095 256.8);
}

.dark {
  --background: oklch(0.145 0.028 261.692);
  --foreground: oklch(0.984 0.003 247.858);
  --card: oklch(0.208 0.035 264.5);
  --card-foreground: oklch(0.984 0.003 247.858);
  --popover: oklch(0.208 0.035 264.5);
  --popover-foreground: oklch(0.984 0.003 247.858);
  --primary: oklch(0.746 0.16 232.661);
  --primary-foreground: oklch(0.145 0.028 261.692);
  --secondary: oklch(0.279 0.041 260.031);
  --secondary-foreground: oklch(0.984 0.003 247.858);
  --muted: oklch(0.279 0.041 260.031);
  --muted-foreground: oklch(0.704 0.04 256.788);
  --accent: oklch(0.279 0.041 260.031);
  --accent-foreground: oklch(0.984 0.003 247.858);
  --destructive: oklch(0.637 0.237 25.331);
  --destructive-foreground: oklch(0.145 0.028 261.692);
  --success: oklch(0.723 0.219 149.579);
  --success-foreground: oklch(0.145 0.028 261.692);
  --warning: oklch(0.769 0.188 70.08);
  --warning-foreground: oklch(0.145 0.028 261.692);
  --info: oklch(0.623 0.214 259.815);
  --info-foreground: oklch(0.145 0.028 261.692);
  --border: oklch(0.372 0.044 257.287);
  --input: oklch(0.372 0.044 257.287);
  --ring: oklch(0.746 0.16 232.661);
  --chart-1: oklch(0.746 0.16 232.661);
  --chart-2: oklch(0.723 0.219 149.579);
  --chart-3: oklch(0.769 0.188 70.08);
  --chart-4: oklch(0.637 0.237 25.331);
  --chart-5: oklch(0.623 0.214 259.815);
  --sidebar: oklch(0.208 0.035 264.5);
  --sidebar-foreground: oklch(0.984 0.003 247.858);
  --sidebar-primary: oklch(0.746 0.16 232.661);
  --sidebar-primary-foreground: oklch(0.145 0.028 261.692);
  --sidebar-accent: oklch(0.279 0.041 260.031);
  --sidebar-accent-foreground: oklch(0.984 0.003 247.858);
  --sidebar-border: oklch(0.372 0.044 257.287);
  --sidebar-ring: oklch(0.746 0.16 232.661);
}

@theme inline {
  --font-sans: "Plus Jakarta Sans Variable", ui-sans-serif, system-ui, sans-serif;
  --radius-sm: calc(var(--radius) * 0.6);
  --radius-md: calc(var(--radius) * 0.8);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-success: var(--success);
  --color-success-foreground: var(--success-foreground);
  --color-warning: var(--warning);
  --color-warning-foreground: var(--warning-foreground);
  --color-info: var(--info);
  --color-info-foreground: var(--info-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground antialiased;
  }
}
```

---

## 4. Komponen shadcn/ui, Override 48px & Ikon `lucide-react`

Install komponen resmi dari shadcn MCP di `apps/web`:
```powershell
cd apps\web
bunx shadcn@latest add button card badge checkbox input label select tabs table sheet dialog separator skeleton alert switch sidebar
```

**Penyesuaian Resmi di Source `src/components/ui/` (jangan ulangi `h-12` di setiap halaman):**
- `button.tsx`: ubah ukuran `default` ke `h-12 px-4` dan `icon` ke `size-12` (ruang jempol 48px konsisten).
- `input.tsx` & `select.tsx` (`SelectTrigger`): set default tinggi `h-12 px-4`.
- `card.tsx`: pastikan padding rata 4 sisi (`p-4 md:p-6`), jarak antar elemen internal `gap-2` atau `gap-4`.
- `sidebar.tsx`: biarkan `Sidebar` hanya aktif di `md:` (`>= 768px`, tablet/laptop/desktop). Jangan pakai mode mobile `Sheet` bawaan `Sidebar` karena mobile (`< 768px`) memakai bottom navigation (`MobileBottomNav.tsx`).

Standar ikon `lucide-react` (`size-4` tombol/label, `size-5` header/nav): `Scale`, `SlidersHorizontal`, `FileSearch`, `FileCheck2`, `AlertTriangle`, `FileWarning`, `ShieldCheck`, `FolderOpen`, `Upload`, `Check`, `X`, `ExternalLink`, `LogOut`, `PanelLeft`. Dilarang ikon AI generik (`Sparkles`, `Wand2`, `Bot`, `Zap`, `Star`).
