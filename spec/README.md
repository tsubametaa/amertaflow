# Indeks Master `/spec` — Terpisah per Domain (Web, AI, n8n, Blockchain, Testing)

Folder **`/spec`** dibagi rapi ke **5 subfolder terpisah** supaya tidak tertukar mana bagian Web, AI/OCR, n8n, Blockchain/IoT, dan Testing Skripsi.

> **Seluruh spesifikasi diverifikasi terhadap dokumentasi resmi di Context7:**  
> `TanStack Start` (`/websites/tanstack_start_framework_react`) • `Supabase` (`/websites/supabase_guides`) • `MotherDuck` (`/websites/motherduck`) • `DuckDB` (`/duckdb/duckdb-python`) • `scikit-learn` (`/websites/scikit-learn_stable`) • `FastAPI` (`/websites/fastapi_tiangolo`) • `PyMuPDF` (`/pymupdf/pymupdf`) • `RapidOCR` (`/rapidai/rapidocr`) • `n8n` (`/n8n-io/n8n-docs`) • `Foundry` (`/websites/getfoundry_sh`) • `web3.py` (`/apeworx/web3.py`)

---

## Peta Folder `/spec` (Pilih Sesuai Bagian yang Sedang Dikerjakan)

| Folder Spec | Target Kode | File Panduan | Ringkasan Isi |
| :--- | :--- | :--- | :--- |
| **`spec/web/`** | `apps/web` | **[00_STANDAR_KODE_DAN_UI.md](web/00_STANDAR_KODE_DAN_UI.md)**<br>**[01_AUTH_DRIZZLE_DAN_BFF.md](web/01_AUTH_DRIZZLE_DAN_BFF.md)**<br>**[02_DESIGN_SYSTEM_SHADCN.md](web/02_DESIGN_SYSTEM_SHADCN.md)**<br>**[03_STRUKTUR_HALAMAN_MOBILE_FIRST.md](web/03_STRUKTUR_HALAMAN_MOBILE_FIRST.md)** | (0) Aturan global <= 300 baris/file, Ponytail & Anti-Slop.<br>(1) Better Auth, Drizzle (Supabase Postgres), `createMiddleware`, BFF.<br>(2) shadcn/ui, 5 aturan spacing (8/16/24), Plus Jakarta Sans, 60-30-10, Lucide.<br>(3) 5 layar mobile-first, 4 UI states, struktur komponen. |
| **`spec/ai/`** | `apps/bot` | **[README.md](ai/README.md)**<br>**[01_MATERIALITAS_DAN_SAMPLING_MOTHERDUCK.md](ai/01_MATERIALITAS_DAN_SAMPLING_MOTHERDUCK.md)**<br>**[02_ARSITEKTUR_OCR_OFFLINE_DAN_PRIVASI.md](ai/02_ARSITEKTUR_OCR_OFFLINE_DAN_PRIVASI.md)**<br>**[03_KLASIFIKASI_HALAMAN_DAN_SELECTIVE_FILTER.md](ai/03_KLASIFIKASI_HALAMAN_DAN_SELECTIVE_FILTER.md)**<br>**[04_PARSER_DOKUMEN_VALIDASI_DAN_MINI_PDF.md](ai/04_PARSER_DOKUMEN_VALIDASI_DAN_MINI_PDF.md)**<br>**[05_KONTRAK_API_DAN_TESTING_AI.md](ai/05_KONTRAK_API_DAN_TESTING_AI.md)** | Peta 8 celah audit + struktur rapi `apps/bot`, MotherDuck + `IsolationForest` + Benford (`scipy`), OCR offline in-memory & tuning CPU 87 hal., Title-Zone classifier (anti false-positive PO), Spatial Parser + Mini-PDF, & Async Job + pytest. |
| **`spec/n8n/`** | `automation/n8n` | **[01_WORKFLOW_DRIVE_SHEETS.md](n8n/01_WORKFLOW_DRIVE_SHEETS.md)** | Google OAuth2 gratis, Parent (`Loop Over Items` `Batch Size: 1`) + Sub-workflow `Return` (n8n 2.50), `Form-Data` + `Timeout: 120000` ms, `Return All Matches`. |
| **`spec/blockchain/`** | `blockchain/` & `apps/bot` | **[README.md](blockchain/README.md)**<br>**[01_SMART_CONTRACT_AUDIT_ANCHOR.md](blockchain/01_SMART_CONTRACT_AUDIT_ANCHOR.md)**<br>**[02_WEB3_CLIENT_DAN_FASTAPI.md](blockchain/02_WEB3_CLIENT_DAN_FASTAPI.md)**<br>**[03_IOT_SIMULATOR_DAN_3WAY_MATCH.md](blockchain/03_IOT_SIMULATOR_DAN_3WAY_MATCH.md)** | Struktur Foundry, `AuditAnchor.sol` (custom errors, access control, batch), `Deploy.s.sol`, `web3.py v8` signing & fail-soft FastAPI, simulator IoT canonical hash & 3-Way Match. |
| **`spec/testing/`** | `data/` & `apps/bot/tests` | **[01_DATASET_TESTING_DAN_SKRIPSI.md](testing/01_DATASET_TESTING_DAN_SKRIPSI.md)** | Generator GL 50k + bundle PDF simulasi, unit test `pytest`, & desain eksperimen Bab 4 Skripsi. |

---

## Ringkasan Penempatan `.env` & Menjalankan 3 Service

| Lokasi Env | Dipakai Oleh | Isi Utama |
| :--- | :--- | :--- |
| **`c:\project-uta\finance\.env`** | `apps/bot` (FastAPI) | `MOTHERDUCK_TOKEN`, `MOTHERDUCK_DATABASE`, `INTERNAL_API_TOKEN`, `BLOCKCHAIN_RPC_URL`, `AUDIT_CONTRACT_ADDRESS`, `BLOCKCHAIN_ANCHOR_PRIVATE_KEY`, `AUDIT_DOC_KEY_SALT` |
| **`c:\project-uta\finance\apps\web\.env.local`** | `apps/web` (TanStack Start + Drizzle) | `DATABASE_URL` (Supabase Postgres), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `INTERNAL_API_TOKEN`, `FASTAPI_BASE_URL`, `N8N_VOUCHING_WEBHOOK_URL` |
| **UI n8n (`http://localhost:5678`)** | `n8n` | Kredensial **Google Drive OAuth2** & **Google Sheets OAuth2** (gratis dari Google Cloud Console) |

```powershell
# Terminal 1 — FastAPI Bot / AI Engine (http://127.0.0.1:8000/docs)
cd apps\bot; .\.venv\Scripts\python.exe -m fastapi dev app\main.py --port 8000

# Terminal 2 — TanStack Start Web (http://localhost:3000)
cd apps\web; bun dev

# Terminal 3 — n8n Automation (http://localhost:5678)
$env:N8N_DEFAULT_BINARY_DATA_MODE = "filesystem"; $env:N8N_PAYLOAD_SIZE_MAX = "100"; n8n start

# Terminal 4 (Opsional saat implementasi Blockchain) — Foundry Anvil persisten (http://127.0.0.1:8545)
anvil --state blockchain/state.json
```
