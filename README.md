# Sistem Otomasi Sampling & Selective Vouching Audit Eksternal

## Proyek Apa Ini?

Proyek ini adalah **platform otomasi audit eksternal laporan keuangan** untuk membantu auditor Kantor Akuntan Publik (KAP) maupun riset/skripsi **Sarjana (S1) Akuntansi** dalam menjalankan dua prosedur substantif yang paling menyita waktu:

1. **Otomasi Sampling Berbasis Risiko (SA 315, SA 320, SA 530)** — Memindai **100% populasi Buku Besar (General Ledger / GL)** berdasarkan batas materialitas yang ditentukan sendiri oleh auditor (_Overall Materiality_, _Performance Materiality_, _Clearly Trivial_) untuk memprioritaskan **sampel yang material**, **transaksi dengan dokumen tidak lengkap**, dan **anomali risiko** (ala MindBridge), baru dilengkapi porsi kecil sampel acak tambahan.
2. **Selective Multi-Document Vouching (SA 500, SA 230)** — Memilah secara otomatis berkas PDF gabungan milik klien (yang sering berisi 33–94 halaman campuran PDF digital + hasil scan berukuran 16–46 MB) dan **hanya membaca & mencocokkan dokumen yang dipilih auditor** sesuai akun yang diaudit (mis. pada akun _Inventory_, cukup _Invoice + Faktur Pajak + Purchase Order_ saja — dokumen lain seperti RO, BAST, Agreement, dan Delivery Order otomatis dilewati).

## Untuk Apa Proyek Ini Dibangun?

- **Mempercepat kerja auditor**: memangkas waktu penyaringan ribuan hingga ratusan ribu baris GL dan menghindari scroll manual puluhan halaman PDF per sampel (dilengkapi pembuatan **Mini-PDF bukti terpilih** untuk review senior/partner).
- **Mencegah kebocoran data rahasia klien ke publik (Prioritas Keamanan #1)**: seluruh pemrosesan OCR & pembacaan dokumen berjalan **100% lokal (offline) dan di memori (RAM)** tanpa mengirim dokumen klien ke API AI publik — mematuhi **Prinsip Kerahasiaan Kode Etik IAPI** dan **UU PDP**.
- **Ramah laptop standar (Cost-Effective)**: dioptimalkan untuk perangkat kerja auditor/mahasiswa akuntansi (**Intel Core 5 120U tanpa GPU RTX/GTX**) dan seluruh database cloud menggunakan **Free Tier (0 Rupiah, tanpa kartu kredit)**.
- **Siap untuk Pemakaian Pribadi & Skripsi S1 Akuntansi**: menggabungkan 3 pilar teknologi (**Big Data**, **IoT**, dan **Blockchain** sebagai proteksi sekunder integritas) yang dipetakan langsung ke Standar Audit (**SA 230, SA 315, SA 320, SA 500, SA 530**).

---

## Arsitektur Sistem (3 Service + 2 Cloud Database Gratis)

| Komponen                       | Lokasi           | Teknologi                                | Peran Utama                                                                                                                                                                  |
| :----------------------------- | :--------------- | :--------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Web Dashboard & BFF**        | `apps/web`       | **Next.js 16 (Bun + TypeScript)**        | Ruang kerja auditor: login, atur materialitas, pilih akun & checklist dokumen vouching, review KKA & _sign-off_, serta BFF penghubung ke FastAPI & n8n.                      |
| **AI, Analytics & OCR Engine** | `apps/bot`       | **FastAPI (Python 3.12)**                | Big Data Risk Scoring & Sampling (`DuckDB`), Selective Offline OCR (`PyMuPDF` + `RapidOCR ONNX`), dan verifikasi IoT + Blockchain (`web3.py`).                               |
| **Workflow Automation**        | `automation/n8n` | **n8n 2.50 (Node.js Standalone)**        | Otomasi integrasi **Google Drive** (bundle PDF 16–46 MB) ↔ FastAPI OCR ↔ **Google Sheets** (PBC & KKA) ↔ Webhook Next.js (hemat RAM pakai `Loop Over Items` + Sub-workflow). |
| **Database 1 (Auth & App)**    | Cloud            | **Supabase (PostgreSQL Free)**           | Auth & Role Auditor (`junior`/`senior`/`partner`), isolasi data klien via **Row Level Security (RLS)**, metadata engagement, dan status KKA.                                 |
| **Database 2 (Big Data GL)**   | Cloud            | **MotherDuck (Cloud DuckDB Free 10 GB)** | Gudang 100% populasi GL & query analitik risiko skala besar (terhubung lewat 1 parent connection di FastAPI `lifespan` + 1 cursor per request).                              |

---

## Peta Dokumentasi & Spec Implementasi

### Konsep Audit & Bahan Diskusi Akuntansi (`/docs`)

- **[Dokumentasi Lengkap Sistem & Arsitektur](docs/DOKUMENTASI_SISTEM_AUDIT_VOUCHING.md)** — Penjelasan lengkap konsep audit, pemetaan SA, multi-akun, privasi data, dan arsitektur teknis.
- **[Panduan PDF Bahasa Umum untuk Anak Akuntansi](docs/Panduan_Audit_Vouching_Otomatis_untuk_Akuntansi2.pdf)** — Versi PDF 5 halaman bergambar & bebas jargon IT (cocok untuk diskusi dengan teman akuntansi / dosen pembimbing).

### Spec Implementasi Mandiri per Fitur (`/spec`)

- **[Indeks Master Spec & Peta Struktur Proyek](spec/README.md)** — Peta folder, penempatan `.env`, dan urutan pengerjaan 6 fitur:
  1. [Fitur 1 — Auth Supabase, RLS & Dashboard BFF Next.js](spec/01_AUTH_DAN_DASHBOARD_SUPABASE.md)
  2. [Fitur 2 — Materialitas Auditor & Otomasi Sampling MotherDuck](spec/02_MATERIALITAS_DAN_SAMPLING_MOTHERDUCK.md)
  3. [Fitur 3 — Selective Offline OCR (PDF Campuran 16–46 MB) & Mini-PDF](spec/03_SELECTIVE_OCR_DAN_MINI_PDF.md)
  4. [Fitur 4 — Workflow n8n (Google Drive ↔ FastAPI ↔ Google Sheets)](spec/04_WORKFLOW_N8N_DRIVE_SHEETS.md)
  5. [Fitur 5 — Verifikasi Fisik IoT & Segel Integritas Blockchain](spec/05_IOT_DAN_BLOCKCHAIN_INTEGRITY.md)
  6. [Fitur 6 — Dataset Simulasi, Testing & Evaluasi Bab 4 Skripsi](spec/06_TESTING_DAN_EVALUASI_SKRIPSI.md)

---

## Quickstart Menjalankan Lokal (3 Terminal)

1. Isi [`.env`](.env.example) di root (untuk `apps/bot` & MotherDuck) dan buat `apps/web/.env.local` (untuk Next.js & Supabase).
2. Jalankan 3 service di 3 terminal PowerShell terpisah:

```powershell
# Terminal 1 — FastAPI Bot / AI Engine (http://127.0.0.1:8000/docs)
cd apps\bot
.\.venv\Scripts\python.exe -m fastapi dev app\main.py --port 8000

# Terminal 2 — Next.js Fullstack Web (http://localhost:3000)
cd apps\web
bun dev

# Terminal 3 — n8n Automation (http://localhost:5678)
$env:N8N_DEFAULT_BINARY_DATA_MODE = "filesystem"
$env:N8N_PAYLOAD_SIZE_MAX = "100"
n8n start
```
