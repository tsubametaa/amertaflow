# n8n Automation Workflows

Simpan hasil export `.json` workflow n8n di folder `workflows/` agar ter-versioning di Git.

## Menjalankan n8n Lokal untuk File PDF Besar (16–46 MB per Sampel)

```powershell
# Pastikan mode binary filesystem aktif & payload webhook cukup besar (PowerShell)
$env:N8N_DEFAULT_BINARY_DATA_MODE = "filesystem"
$env:N8N_PAYLOAD_SIZE_MAX = "100"
n8n start
```

## Pola Wajib Hemat RAM (Terverifikasi Context7 `/n8n-io/n8n-docs`)
Karena 1 file PDF klien bisa berukuran **16–46 MB (33–94 halaman)**, pisahkan menjadi **2 workflow**:

1. **`workflows/01_vouching_parent.json`** — Webhook dari TanStack Start (`apps/web`: `drive_folder_id`, `account_type`, `selected_doc_types`) → Google Drive List Files → Code Node ekstrak nomor sampel (`^(\d+)`) → **`Loop Over Items` (`Batch Size: 1`)** → **`Execute Workflow`** memanggil sub-workflow.
2. **`workflows/02_vouching_single_file.json`** (Sub-workflow per 1 file) — Google Drive Download → HTTP Request (`Form-Data`: `n8n Binary File` + `Form Data` teks, **`Options → Timeout: 120000`** ms → FastAPI `POST /api/v1/ocr/vouch-bundle`) → Google Sheets `Get Row(s)` (**`Return All Matches`**) → `Compare Datasets` (**`Include Both Versions`**) → Google Sheets `Append or Update Row` → POST Callback ke TanStack Start (`http://127.0.0.1:3000/api/webhooks/n8n`) → kembalikan JSON ringkas (~1 KB) ke Parent agar RAM 46 MB langsung dilepas.
