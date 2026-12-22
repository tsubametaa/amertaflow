# [GLOBAL] Standar Kode, Batas 300 Baris & Anti-Slop

Aturan ini berlaku untuk seluruh kode di repo (`apps/web`, `apps/bot`, `blockchain`), disarikan dari `spec/docs/ponytail.md`, `spec/docs/ANTI_SLOP_CODE.md`, dan `spec/docs/ANTISLOP-ID.md`.

## 1. Batas Ukuran File (Maksimal 300 Baris)

- Setiap file kode maupun spec wajib **maksimal 300 baris**.
- Jika file mendekati 250-300 baris, pecah berdasarkan tanggung jawab (bukan asal potong):
  - Fitur web (`apps/web/src/features/<fitur>/`): wajib pisahkan `components/`, `constants.ts`, `types.ts`, `logic.ts`, `functions.ts`, dan satukan ekspornya di 1 barrel `index.ts` agar file page di `src/routes/` hanya memakai 1 import fitur.
  - Server-only DB (`server.ts`): jangan diekspor melalui barrel `index.ts` agar tidak masuk ke bundle client Vite.
  - Backend Python (`apps/bot`): pisah `routers/`, `schemas/`, dan `services/`.
- Folder wajib tetap dangkal dan rapi (maksimal 3-4 tingkat di bawah `src/`).

## 2. Prinsip Ponytail (Minimal & Tuntas)

1. Tulis kode paling ringkas yang menyelesaikan masalah secara utuh.
2. Pakai helper, komponen shadcn, dan dependency yang sudah terinstall (`lucide-react`, `clsx`, `tailwind-merge`, `drizzle-orm`, `better-auth`). Jangan tambah library untuk hal 5 baris.
3. Dilarang membuat wrapper, abstraksi, config, atau kode "untuk nanti" yang tidak diminta.
4. Selesaikan sampai tuntas: semua pemanggil, validasi input, penanganan error, dan minimal 1 test untuk logika non-trivial (perhitungan materialitas, parser, security).
5. Jika memakai jalan pintas berbatas, tulis satu baris: `// shortcut: <batasnya>, <kapan harus upgrade>`.

## 3. Kebersihan Komentar (`ANTI_SLOP_CODE.md`)

- **Dilarang**: pemisah dekoratif (`// ====`), banner ALL CAPS, komentar yang mengulang baris kode, narasi langkah (`// Step 1`), emoji di komentar, label kosong (`// Main logic`), atau TODO tidak jelas.
- **Wajib simpan**: komentar singkat (sentence case) yang menjelaskan **alasan (why)**, aturan bisnis audit (SA), edge case, atau batasan keamanan.

## 4. Aturan Anti-Slop UI (`ANTISLOP-ID.md`)

- **R-01 / R-07**: Tanpa gradient biru-ungu, glow dekoratif, glassmorphism di semua elemen, atau background grid kotak-kotak.
- **R-02**: Tanpa karakter em dash di teks UI maupun copywriting. Pakai koma, titik, titik dua, atau tanda kurung.
- **R-04**: Tanpa ikon AI generik (Sparkle, Star, Magic, Lightning, Robot, Orb).
- **R-09 / R-15 / R-16**: Tanpa badge "AI Powered / Beta / New", tanpa CTA generik ("Get Started"), tanpa buzzword marketing, dan tanpa statistik palsu.
- **R-24 / R-26**: Setiap tombol, form, tab, dan link navbar wajib berfungsi nyata atau tidak usah dipasang.
- **R-27 / R-32**: Setiap layar data wajib punya 4 state (Empty, Loading, Error, Populated) serta aksesibilitas keyboard (`Tab`, `Enter`, `Escape`) dan fokus terlihat jelas.
- **R-35**: Wajib jalankan build/dev dan cek mobile (`360px`) + desktop (`1280px`) + kedua tema (light/dark) sebelum dianggap selesai.
