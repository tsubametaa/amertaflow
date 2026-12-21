# Indeks Master Spec — Struktur Proyek & Panduan Implementasi per Fitur

Folder **`/spec`** ini adalah **sumber utama panduan implementasi mandiri** yang sudah dipecah per fitur agar mudah dikerjakan bertahap.

> **Seluruh spesifikasi teknis diverifikasi terhadap dokumentasi resmi di Context7:**  
> `Next.js` (`/vercel/next.js`) • `Supabase Auth/SSR/RLS` (`/websites/supabase_guides`) • `MotherDuck` (`/websites/motherduck`) • `DuckDB` (`/duckdb/duckdb-python`) • `FastAPI` (`/websites/fastapi_tiangolo`) • `PyMuPDF` (`/pymupdf/pymupdf`) • `RapidOCR` (`/rapidai/rapidocr`) • `n8n` (`/n8n-io/n8n-docs`) • `web3.py` (`/apeworx/web3.py`)

---

## 1. Urutan Pengerjaan per Fitur (6 Modul)

| Urutan | File Spec Fitur | Lokasi Kerja | Fokus Utama |
| :---: | :--- | :--- | :--- |
| **1** | **[01_AUTH_DAN_DASHBOARD_SUPABASE.md](01_AUTH_DAN_DASHBOARD_SUPABASE.md)** | `apps/web` | Login auditor (`@supabase/ssr` + **`src/proxy.ts`** Next.js 16), schema Postgres + RLS per klien, & BFF Route Handlers. |
| **2** | **[02_MATERIALITAS_DAN_SAMPLING_MOTHERDUCK.md](02_MATERIALITAS_DAN_SAMPLING_MOTHERDUCK.md)** | `apps/bot` | Koneksi MotherDuck (`lifespan` + cursor per request), kalkulator materialitas SA 320, & prioritas sampling (Material + Dokumen Tidak Lengkap + Anomali + Sedikit Acak). |
| **3** | **[03_SELECTIVE_OCR_DAN_MINI_PDF.md](03_SELECTIVE_OCR_DAN_MINI_PDF.md)** | `apps/bot` | Two-stage triage PDF campuran digital + scan (16–46 MB) 100% lokal & in-memory (`PyMuPDF` crop 35% atas `csGRAY` + `RapidOCR 3.x`), skip dokumen tak dipilih, guardrail `DPP+PPN==Total`, & Mini-PDF SA 230. |
| **4** | **[04_WORKFLOW_N8N_DRIVE_SHEETS.md](04_WORKFLOW_N8N_DRIVE_SHEETS.md)** | `automation/n8n` | Setup Google OAuth2 gratis, Parent (`Loop Over Items` `Batch Size: 1`) + Sub-workflow file besar (`Form-Data` + `Timeout: 120000` ms + `Return All Matches`). |
| **5** | **[05_IOT_DAN_BLOCKCHAIN_INTEGRITY.md](05_IOT_DAN_BLOCKCHAIN_INTEGRITY.md)** | `blockchain` & `apps/bot` | Log fisik gudang IoT (3-Way Match) + Smart Contract mini `AuditAnchor.sol` + `web3.py` verifikasi hash SHA-256 tanpa data mentah. |
| **6** | **[06_TESTING_DAN_EVALUASI_SKRIPSI.md](06_TESTING_DAN_EVALUASI_SKRIPSI.md)** | `data` & `apps/bot/tests` | Generator GL 50k baris + bundle PDF simulasi multi-akun, unit test `pytest`, dan desain eksperimen Bab 4 Skripsi. |

---

## 2. Peta Struktur Folder Monorepo

```text
c:\project-uta\finance\
├── apps/
│   ├── web/                              # Next.js 16 (Bun + TypeScript + Tailwind 4) — SUDAH TERINSTALL
│   │   ├── src/
│   │   │   ├── proxy.ts                  # [Fitur 1] Session refresh Supabase Auth (Next.js 16)
│   │   │   ├── lib/supabase/             # [Fitur 1] client.ts & server.ts
│   │   │   └── app/
│   │   │       ├── login/                # [Fitur 1] Halaman login auditor
│   │   │       ├── (dashboard)/          # [Fitur 1-3] Materialitas, Sampling, Selective Vouching & KKA
│   │   │       └── api/                  # [Fitur 1] BFF Route Handlers (ai/, vouching/start, webhooks/n8n)
│   │   └── .env.local                    # Env khusus Next.js + Supabase
│   │
│   └── bot/                              # FastAPI (Python 3.12 + .venv) — SUDAH TERINSTALL
│       ├── app/
│       │   ├── main.py                   # Entrypoint FastAPI + MotherDuck lifespan + include_router
│       │   ├── config.py                 # Baca root `.env` & optional `apps/bot/.env`
│       │   ├── dependencies.py           # Guard `X-Internal-Token` & `get_duckdb_cursor`
│       │   ├── schemas/audit.py          # Enum Akun & Dokumen, MaterialityInput, SamplingRequest
│       │   ├── routers/                  # analytics.py, ocr.py, integrity.py
│       │   └── services/                 # duck_analytics.py, doc_classifier.py, local_ocr.py, iot_verifier.py, chain_client.py
│       └── tests/test_health.py          # Smoke & contract tests (4/4 PASSED)
│
├── automation/n8n/                       # [Fitur 4] Export workflow .json (Parent + Sub-workflow)
├── blockchain/                           # [Fitur 5] AuditAnchor.sol & iot_simulator.py
├── data/                                 # [Fitur 6] Dataset GL simulasi, bundle PDF, log IoT
├── docs/                                 # Dokumentasi konsep audit & panduan PDF bahasa umum
├── spec/                                 # <-- (folder ini) 6 spec implementasi detail per fitur
├── .env                                  # Env root (dibaca otomatis oleh apps/bot + MotherDuck)
├── .env.example
└── README.md
```

---

## 3. Ringkasan Penempatan `.env` & Menjalankan 3 Service

| Lokasi Env | Dipakai Oleh | Isi Utama |
| :--- | :--- | :--- |
| **`c:\project-uta\finance\.env`** | `apps/bot` (FastAPI) | `MOTHERDUCK_TOKEN`, `MOTHERDUCK_DATABASE`, `INTERNAL_API_TOKEN`, `BLOCKCHAIN_RPC_URL` |
| **`c:\project-uta\finance\apps\web\.env.local`** | `apps/web` (Next.js) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `INTERNAL_API_TOKEN`, `FASTAPI_BASE_URL`, `N8N_VOUCHING_WEBHOOK_URL` |
| **UI n8n (`http://localhost:5678`)** | `n8n` | Kredensial **Google Drive OAuth2** & **Google Sheets OAuth2** (gratis dari Google Cloud Console) |

```powershell
# Terminal 1 — FastAPI Bot (http://127.0.0.1:8000/docs)
cd apps\bot; .\.venv\Scripts\python.exe -m fastapi dev app\main.py --port 8000

# Terminal 2 — Next.js Web (http://localhost:3000)
cd apps\web; bun dev

# Terminal 3 — n8n Automation (http://localhost:5678)
$env:N8N_DEFAULT_BINARY_DATA_MODE = "filesystem"; $env:N8N_PAYLOAD_SIZE_MAX = "100"; n8n start
```
