# Sistem Otomasi Sampling & Selective Vouching Audit Eksternal (Ala MindBridge)

## Proyek Apa Ini?

Proyek ini adalah **platform otomasi audit eksternal laporan keuangan** untuk membantu auditor Kantor Akuntan Publik (KAP) maupun riset/skripsi **Sarjana (S1) Akuntansi** dalam menjalankan dua prosedur substantif yang paling menyita waktu:

1. **Otomasi Sampling Berbasis Risiko (SA 315, SA 320, SA 530)** — Memindai **100% populasi Buku Besar (General Ledger / GL)** berdasarkan batas materialitas yang ditentukan sendiri oleh auditor (*Overall Materiality*, *Performance Materiality*, *Clearly Trivial*) untuk memprioritaskan **sampel yang material**, **transaksi dengan dokumen tidak lengkap**, dan **anomali risiko** (ala MindBridge), baru dilengkapi porsi kecil sampel acak tambahan.
2. **Selective Multi-Document Vouching (SA 500, SA 230)** — Memilah secara otomatis berkas PDF gabungan milik klien (yang sering berisi 33–94 halaman campuran PDF digital + hasil scan berukuran 16–46 MB) dan **hanya membaca & mencocokkan dokumen yang dipilih auditor** sesuai akun yang diaudit (mis. pada akun *Inventory*, cukup *Invoice + Faktur Pajak + Purchase Order* saja — dokumen lain seperti RO, BAST, Agreement, dan Delivery Order otomatis dilewati).

## Untuk Apa Proyek Ini Dibangun?

- **Mempercepat kerja auditor**: memangkas waktu penyaringan ribuan hingga ratusan ribu baris GL dan menghindari scroll manual puluhan halaman PDF per sampel (dilengkapi pembuatan **Mini-PDF bukti terpilih** untuk review senior/partner).
- **Mencegah kebocoran data rahasia klien ke publik (Prioritas Keamanan #1)**: seluruh pemrosesan OCR & pembacaan dokumen berjalan **100% lokal (offline) dan di memori (RAM)** tanpa mengirim dokumen klien ke API AI publik — mematuhi **Prinsip Kerahasiaan Kode Etik IAPI** dan **UU PDP**.
- **Ramah laptop standar (Cost-Effective)**: dioptimalkan untuk perangkat kerja auditor/mahasiswa akuntansi (**Intel Core 5 120U tanpa GPU RTX/GTX**) dan seluruh database cloud menggunakan **Free Tier (0 Rupiah, tanpa kartu kredit)**.
- **Siap untuk Pemakaian Pribadi & Skripsi S1 Akuntansi**: menggabungkan 3 pilar teknologi (**Big Data**, **IoT**, dan **Blockchain** sebagai proteksi sekunder integritas) yang dipetakan langsung ke Standar Audit (**SA 230, SA 315, SA 320, SA 500, SA 530**).

---

## Arsitektur Sistem (3 Service + 2 Cloud Database Gratis)

| Komponen | Lokasi | Teknologi | Peran Utama |
| :--- | :--- | :--- | :--- |
| **Web Dashboard & BFF** | `apps/web` | **TanStack Start + Better Auth + Drizzle ORM** *(Vite 8, React 19, Tailwind 4, Bun)* | Ruang kerja auditor: login, atur materialitas, pilih akun & checklist dokumen vouching, review KKA & *sign-off*, serta Server Routes / `createServerFn` penghubung ke FastAPI & n8n. |
| **AI, Analytics & OCR Engine** | `apps/bot` | **FastAPI (Python 3.12)** | Big Data Risk Scoring & Sampling (`DuckDB`), Selective Offline OCR (`PyMuPDF` + `RapidOCR ONNX`), dan verifikasi IoT + Blockchain (`web3.py`). |
| **Workflow Automation** | `automation/n8n` | **n8n 2.50 (Node.js Standalone)** | Otomasi integrasi **Google Drive** (bundle PDF 16–46 MB) ↔ FastAPI OCR ↔ **Google Sheets** (PBC & KKA) ↔ Webhook TanStack Start (hemat RAM pakai `Loop Over Items` + Sub-workflow). |
| **Database 1 (Auth & App)** | Cloud | **Supabase (PostgreSQL Free 500 MB)** | Database PostgreSQL untuk **Better Auth** (user/session/role auditor), manajemen engagement/klien, & status Kertas Kerja Audit (KKA) via **Drizzle ORM**. |
| **Database 2 (Big Data GL)** | Cloud | **MotherDuck (Cloud DuckDB Free 10 GB)** | Gudang 100% populasi GL & query analitik risiko skala besar (terhubung lewat 1 parent connection di FastAPI `lifespan` + 1 cursor per request). |

---

## Peta Spec Implementasi (`/spec` — Dipisah per Domain)

- **[Indeks Master Spec](spec/README.md)** — Ringkasan struktur, `.env`, dan cara menjalankan semua service:
  - **Web (`apps/web`)**:
    - [Standar Kode Global (<= 300 Baris/File) & Anti-Slop](spec/web/00_STANDAR_KODE_DAN_UI.md)
    - [Auth Better Auth + Drizzle (Supabase Postgres) & BFF TanStack Start](spec/web/01_AUTH_DRIZZLE_DAN_BFF.md)
    - [Design System Mobile-First (shadcn/ui, Spacing 8/16/24, Plus Jakarta Sans, 60-30-10)](spec/web/02_DESIGN_SYSTEM_SHADCN.md)
    - [Struktur 5 Halaman Mobile-First & Hirarki Komponen](spec/web/03_STRUKTUR_HALAMAN_MOBILE_FIRST.md)
  - **AI & Analytics (`apps/bot`)**:
    - [Materialitas Auditor, MotherDuck & Sampling ML (`IsolationForest`)](spec/ai/01_MATERIALITAS_DAN_SAMPLING_MOTHERDUCK.md)
    - [Selective Offline OCR (PDF Campuran 16–46 MB) & Mini-PDF SA 230](spec/ai/02_SELECTIVE_OCR_DAN_MINI_PDF.md)
  - **n8n (`automation/n8n`)**: [Workflow Google Drive ↔ FastAPI ↔ Google Sheets (Parent + Sub-workflow)](spec/n8n/01_WORKFLOW_DRIVE_SHEETS.md)
  - **Blockchain & IoT (`blockchain/`)**:
    - [Indeks & Struktur Foundry](spec/blockchain/README.md)
    - [Smart Contract `AuditAnchor.sol`, Unit Test & Deploy](spec/blockchain/01_SMART_CONTRACT_AUDIT_ANCHOR.md)
    - [Integrasi `web3.py` v8 & FastAPI](spec/blockchain/02_WEB3_CLIENT_DAN_FASTAPI.md)
    - [Simulator IoT, 3-Way Match & Tamper Test](spec/blockchain/03_IOT_SIMULATOR_DAN_3WAY_MATCH.md)
  - **Testing & Skripsi (`data/` & `tests/`)**: [Dataset Simulasi Multi-Akun, Pytest & Evaluasi Bab 4 Skripsi](spec/testing/01_DATASET_TESTING_DAN_SKRIPSI.md)

---

## Quickstart Menjalankan Lokal (3 Terminal)

1. Isi `.env` di root (untuk `apps/bot` & MotherDuck) dan `apps/web/.env.local` (untuk TanStack Start, Drizzle `DATABASE_URL` Supabase Postgres, & Better Auth).
2. Jalankan 3 service di 3 terminal PowerShell terpisah:

```powershell
# Terminal 1 — FastAPI Bot / AI Engine (http://127.0.0.1:8000/docs)
cd apps\bot
.\.venv\Scripts\python.exe -m fastapi dev app\main.py --port 8000

# Terminal 2 — TanStack Start Web (http://localhost:3000)
cd apps\web
bun dev

# Terminal 3 — n8n Automation (http://localhost:5678)
$env:N8N_DEFAULT_BINARY_DATA_MODE = "filesystem"
$env:N8N_PAYLOAD_SIZE_MAX = "100"
n8n start
```
