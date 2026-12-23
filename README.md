# Sistem Otomasi Sampling & Selective Vouching Audit Eksternal

## Proyek Apa Ini?

Alat bantu audit laporan keuangan untuk auditor Kantor Akuntan Publik (KAP) dan penelitian S1 Akuntansi. Sistem ini mengerjakan dua pekerjaan audit yang paling memakan waktu:

1. **Otomasi Sampling Berbasis Risiko (SA 315, SA 320, SA 530)**
   Memeriksa 100% baris Buku Besar (General Ledger / GL) menggunakan batas materialitas hitungan auditor sendiri (*Overall Materiality*, *Performance Materiality*, *Clearly Trivial*). Sistem mengutamakan transaksi material, transaksi dengan dokumen tidak lengkap, dan transaksi janggal, baru menambahkan porsi kecil sampel acak.
2. **Selective Multi-Document Vouching (SA 500, SA 230)**
   Auditor cukup mengunggah 1 file PDF gabungan dari klien (puluhan halaman scan miring atau campur aduk) lalu memilih dokumen yang ingin diuji sesuai akun (contoh untuk *Inventory*: cukup *Invoice*, *Faktur Pajak*, dan *Purchase Order*). Dokumen lain otomatis dilewati.

---

## Cara Kerja Mesin Audit (`apps/bot`) dalam Bahasa Umum

Mesin utama di `apps/bot` sudah berjalan dan lulus **36 pengujian otomatis (`pytest`)** untuk modul Sampling dan OCR:

- **Bebas kebocoran data klien**: Semua foto dan PDF dibaca 100% offline di laptop auditor dan hanya disimpan sementara di memori (RAM), tanpa dikirim ke AI publik atau disimpan ke hard disk. Hasil Mini-PDF otomatis terhapus setelah diunduh atau lewat 15 menit.
- **Tahan berkas scan yang berantakan**: Otomatis menyesuaikan kemiringan scan kecil, halaman miring 90/180/270 derajat, tinta pudar, multi-nota dalam 1 lembar, dan membaca QR pada Faktur Pajak.
- **Otomatis memisah banyak dokumen dalam 1 file**: Jika 1 file sampel pembayaran berisi beberapa invoice sekaligus, sistem memecahnya menjadi daftar per dokumen (`Invoice #1`, `Invoice #2`, dst.) agar nominal tidak saling menimpa, lalu menjumlahkan total gabungannya.
- **Tidak asal meloloskan angka salah (*Zero Silent Misread*)**: Sistem mengecek rumus `DPP + PPN = Total`, mencocokkan total antar dokumen (*Invoice*, *Faktur Pajak*, *PO*), dan menandai angka yang tingkat keyakinannya di bawah 90% untuk dicek singkat oleh auditor.
- **Otomatis membuat Mini-PDF bukti (SA 230)**: Berkas tebal puluhan halaman diringkas menjadi PDF kecil yang hanya berisi dokumen terpilih dan halaman yang perlu dicek senior/partner.
- **Ramah laptop standar & gratis**: Berjalan di laptop biasa (Intel Core 5 120U tanpa kartu grafis RTX/GTX) dengan database cloud gratis.

---

## Status Komponen Proyek

| Komponen | Lokasi | Peran untuk Pengguna | Status Saat Ini |
| :--- | :--- | :--- | :--- |
| **Mesin Sampling & OCR Offline** | `apps/bot` | Analisis 100% GL, pilah dokumen PDF, baca angka offline, validasi hitungan, buat Mini-PDF | **Aktif** (36 test lulus; modul Blockchain/IoT masih kerangka) |
| **Aplikasi Web Auditor** | `apps/web` | Tampilan kerja auditor: login, atur materialitas, pilih dokumen, review & *sign-off* KKA | **Dalam pengembangan** (TanStack Start + Drizzle + Better Auth) |
| **Otomasi Drive & Sheets** | `automation/n8n` | Ambil PDF dari Google Drive, kirim ke `apps/bot`, tulis hasil ke Google Sheets (KKA) | **Terpasang** (mengikuti spec workflow) |
| **Integritas Blockchain & IoT** | `blockchain/` | Proteksi tambahan anti-ubah berkas (hanya simpan kode sidik jari hash, tanpa data klien) | **Tahap spesifikasi** |
| **Database Akun** | Cloud (Gratis) | Supabase PostgreSQL hanya untuk tabel akun Better Auth (`user`, `session`, `account`, `verification`) | **Terhubung via `.env`** |
| **Database Audit & Populasi GL** | Cloud (Gratis) | MotherDuck / DuckDB (10 GB) untuk penugasan, materialitas, sampling, vouching, dan data GL (otomatis fallback lokal jika token kosong) | **Siap dipakai** |

---

## Struktur Ringkas `apps/bot`

```text
apps/bot/
├── app/
│   ├── main.py              # Pintu masuk server FastAPI & koneksi database
│   ├── routers/             # Daftar alamat API: analytics (sampling), ocr (vouching), integrity
│   ├── schemas/             # Format data masuk & keluar (termasuk daftar multi-dokumen & total gabungan)
│   ├── sql/                 # Kumpulan query DuckDB/MotherDuck (dipisah per subfolder ingest & scoring)
│   └── services/
│       ├── sampling/        # Hitung materialitas, anomali, uji Benford, skor risiko AI, & 4 prioritas sampel
│       ├── ocr/             # OCR offline, perbaikan citra, pemilah halaman, parser per dokumen, validator, Mini-PDF
│       └── integrity/       # Kerangka verifikasi Blockchain & IoT
└── tests/                   # 36 pengujian otomatis (sampling, klasifikasi, parser, pipeline)
```

### Layanan Utama yang Tersedia di `apps/bot`

- `GET /health` : Cek status server dan mode database (`motherduck` atau `local_duckdb`).
- `GET /api/v1/analytics/account-profiles` : Daftar pilihan dokumen bawaan per akun audit (*Inventory*, *Revenue*, *COGS*, *Fixed Assets*, dll.).
- `POST /api/v1/analytics/sample-gl` : Jalankan sampling otomatis dari file GL (CSV/Parquet di folder `data/`).
- `/api/v1/audit/*` : kontrak API internal data audit di DuckDB/MotherDuck (penugasan, materialitas, sampling, vouching, mini-PDF) yang dipakai BFF `apps/web` dengan header `X-Internal-Token` (implementasi backend dikerjakan terpisah di `apps/bot`).
- `POST /api/v1/ocr/vouch-bundle` : Pilah & baca dokumen terpilih dari 1 file PDF gabungan (tersedia mode `async_mode=true` untuk file tebal agar tidak timeout).
- `GET /api/v1/ocr/jobs/{job_id}` : Pantau progres halaman yang sedang dibaca dan ambil hasil akhir.
- `GET /api/v1/ocr/jobs/{job_id}/mini-pdf` : Unduh sekali Mini-PDF bukti terpilih (otomatis dihapus dari RAM setelah diunduh).

---

## Peta Dokumentasi Teknis (`/spec`)

- **[Indeks Master Spec](spec/README.md)**
  - **AI & Mesin Audit (`apps/bot`)**: [Indeks AI](spec/ai/README.md) | [Sampling & MotherDuck](spec/ai/01_MATERIALITAS_DAN_SAMPLING_MOTHERDUCK.md) | [OCR Offline & Privasi](spec/ai/02_ARSITEKTUR_OCR_OFFLINE_DAN_PRIVASI.md) | [Pemilah Halaman](spec/ai/03_KLASIFIKASI_HALAMAN_DAN_SELECTIVE_FILTER.md) | [Parser & Validasi](spec/ai/04_PARSER_DOKUMEN_VALIDASI_DAN_MINI_PDF.md) | [Kontrak API & Testing](spec/ai/05_KONTRAK_API_DAN_TESTING_AI.md)
  - **Web (`apps/web`)**: [Standar Kode](spec/web/00_STANDAR_KODE_DAN_UI.md) | [Auth & BFF](spec/web/01_AUTH_DRIZZLE_DAN_BFF.md) | [Design System](spec/web/02_DESIGN_SYSTEM_SHADCN.md) | [Struktur Halaman](spec/web/03_STRUKTUR_HALAMAN_MOBILE_FIRST.md)
  - **Otomasi (`automation/n8n`)**: [Workflow Drive & Sheets](spec/n8n/01_WORKFLOW_DRIVE_SHEETS.md)
  - **Blockchain & IoT (`blockchain/`)**: [Indeks](spec/blockchain/README.md) | [Smart Contract](spec/blockchain/01_SMART_CONTRACT_AUDIT_ANCHOR.md) | [Klien Web3](spec/blockchain/02_WEB3_CLIENT_DAN_FASTAPI.md) | [Simulator IoT](spec/blockchain/03_IOT_SIMULATOR_DAN_3WAY_MATCH.md)
  - **Testing & Skripsi**: [Evaluasi & Dataset](spec/testing/01_DATASET_TESTING_DAN_SKRIPSI.md)

---

## Cara Menjalankan Lokal

1. Lengkapi file `.env` di root proyek (dan `apps/web/.env.local` untuk web).
2. Jalankan service di terminal PowerShell terpisah:

```powershell
# Terminal 1 - Mesin Audit & OCR (http://127.0.0.1:8000/docs)
cd apps\bot
.\.venv\Scripts\python.exe -m fastapi dev app\main.py --port 8000

# Uji otomatis apps/bot
cd apps\bot
.\.venv\Scripts\python.exe -m pytest -v

# Terminal 2 - Web Dashboard (http://localhost:3000)
cd apps\web
bun dev

# Terminal 3 - Otomasi n8n (http://localhost:5678)
$env:N8N_DEFAULT_BINARY_DATA_MODE = "filesystem"
$env:N8N_PAYLOAD_SIZE_MAX = "100"
n8n start
```
