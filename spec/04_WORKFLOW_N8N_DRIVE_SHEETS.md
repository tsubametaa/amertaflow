# Fitur 4 — Workflow n8n (Google Drive 16–46 MB ↔ FastAPI ↔ Google Sheets)

> **Referensi Terverifikasi Context7:**
> - **n8n Self-Hosting, Binary Files, Webhook, Loop, HTTP Request, Google Drive, Google Sheets, Compare Datasets** (`/n8n-io/n8n-docs`)

## Tujuan Fitur
Mengotomatisasi pengambilan kumpulan file PDF bundle milik klien dari **Google Drive** (1 file PDF = 1 data sampling, ukuran **16–46 MB / 33–94 halaman**), mengirimnya satu per satu ke **FastAPI (`apps/bot`)**, mencocokkannya dengan **Google Sheets** (termasuk deteksi *double booking*), mengisi **Kertas Kerja Audit (KKA)** khusus dokumen pilihan auditor, lalu mengirim callback ke **TanStack Start (`apps/web`)**.

---

## 1. Setup Kredensial Google OAuth2 (Gratis, Tanpa Kartu Kredit)

1. Buka Google Cloud Console (`https://console.cloud.google.com`) → buat Project baru.
2. **APIs & Services → Library** → aktifkan **Google Drive API** *(wajib agar tidak kena `401 unauthorized`)* dan **Google Sheets API**.
3. **OAuth consent screen** → pilih **External** → tambahkan email Gmail lu di **Test users**.
4. **Credentials → Create Credentials → OAuth client ID (Web application)** → isi Redirect URI: `http://localhost:5678/rest/oauth2-credential/callback`.
5. Masukkan **Client ID & Secret** ke **n8n → Credentials** untuk **Google Drive OAuth2 API** dan **Google Sheets OAuth2 API**.
   *(Catatan Service Account: jika nanti memakai Service Account, folder Drive wajib di-Share manual ke email Service Account tersebut.)*

---

## 2. Menjalankan n8n Mode File Besar (PowerShell)

```powershell
$env:N8N_DEFAULT_BINARY_DATA_MODE = "filesystem"
$env:N8N_PAYLOAD_SIZE_MAX = "100"
n8n start
```

---

## 3. Arsitektur Wajib 2 Workflow (Hemat RAM Laptop Core 5 120U)

Sesuai dokumentasi *Reduce Memory Consumption* Context7 (`/n8n-io/n8n-docs`), **jangan proses 7 file × 40 MB sekaligus di 1 workflow!** Pisahkan menjadi **Parent + Sub-workflow**:

### Workflow A — Parent (`automation/n8n/workflows/01_vouching_parent.json`)
1. **Webhook** (`Method: POST`, `Path: vouching-start`, `Respond: Using 'Respond to Webhook' node`):
   - Menerima JSON kecil dari TanStack Start (`apps/web`): `{ "engagement_id", "drive_folder_id", "account_type", "selected_doc_types" }`.
2. **Google Drive** (`Resource: File/Folder`, `Operation: Search` di `drive_folder_id`, filter MIME `application/pdf`).
3. **Code Node (JavaScript)** — Ekstrak nomor sampel dari nama file (contoh `33 SIJA - PEMBELIAN.pdf` → `sample_no = "33"`):
   ```javascript
   return $input.all().map((item) => {
     const name = item.json.name || '';
     const match = name.match(/^(\d+)/);
     return {
       json: {
         file_id: item.json.id,
         file_name: name,
         drive_url: item.json.webViewLink || `https://drive.google.com/file/d/${item.json.id}/view`,
         sample_no: match ? match[1] : name,
         account_type: $('Webhook').first().json.body.account_type,
         selected_doc_types: $('Webhook').first().json.body.selected_doc_types,
         engagement_id: $('Webhook').first().json.body.engagement_id,
       },
     };
   });
   ```
4. **Loop Over Items** (`Batch Size: 1`) → **Execute Workflow** memanggil Workflow B (`02_vouching_single_file`).
5. Setelah loop selesai → **Respond to Webhook** mengirim ringkasan total file yang berhasil di-vouching ke TanStack Start (`apps/web`).

---

### Workflow B — Sub-workflow (`automation/n8n/workflows/02_vouching_single_file.json`)
1. **Execute Workflow Trigger** (menerima 1 item file dari Parent).
2. **Google Drive** (`Resource: File`, `Operation: Download`, `File: By ID` = `{{ $json.file_id }}`, `Options → Put Output File in Field: data`).
3. **HTTP Request** → `POST http://127.0.0.1:8000/api/v1/ocr/vouch-bundle`:
   - `Headers`: `X-Internal-Token` = nilai `.env`
   - `Options → Timeout`: **`120000`** *(120 detik / 2 menit dalam milidetik agar file 94 halaman di CPU tidak putus di tengah jalan!)*
   - `Body Content Type`: **`Form-Data`** *(WAJIB `Form-Data`, JANGAN `n8n Binary File` di level atas agar bebas error `415 Unsupported Media Type`!)*
   - `Body Parameters`:
     - `Parameter Type: n8n Binary File` → `Name: file`, `Input Data Field Name: data`
     - `Parameter Type: Form Data` → `Name: account_type`, `Value: {{ $json.account_type }}`
     - `Parameter Type: Form Data` → `Name: selected_doc_types`, `Value: {{ JSON.stringify($json.selected_doc_types) }}`
     - `Parameter Type: Form Data` → `Name: sample_id`, `Value: {{ $json.sample_no }}`
4. **Google Sheets** (`Resource: Sheet Within Document`, `Operation: Get Row(s)`):
   - Filter `Column: sample_id` (atau `invoice_no`) = nilai dari langkah sebelumnya.
   - **WAJIB AKTIFKAN**: `Options → Add Option → When Filter Has Multiple Matches → Return All Matches` *(kalau lebih dari 1 baris cocok, langsung beri flag **`DOUBLE_BOOKING`**!)*.
5. **Compare Datasets** (`Input A` = GL Google Sheets, `Input B` = Output OCR FastAPI):
   - `Add Fields to Match`: `sample_id` / `invoice_no`, `total_amount`, `transaction_date`.
   - `When There Are Differences`: **`Include Both Versions`**.
6. **Code Node (JavaScript)**:
   - Hitung `variance = gl_amount - vouched_amount`, cek terhadap `clearly_trivial`, dan tentukan status (`VOUCHED_CLEAN`, `VARIANCE`, `INCOMPLETE_REQUIRED_DOC`, `DOUBLE_BOOKING`, atau `NEEDS_AUDITOR_REVIEW`).
7. **Google Sheets** (`Operation: Append or Update Row`, `Mapping Column Mode: Map Each Column Manually`, `Column to Match On: sample_id`) → tulis hasil KKA khusus dokumen terpilih.
8. **HTTP Request (Callback ke TanStack Start `apps/web`)** → `POST http://127.0.0.1:3000/api/webhooks/n8n` (header `X-Internal-Token`).
9. **Node Terakhir (Edit Fields)**: **Hanya kembalikan JSON kecil (~1 KB)** (`sample_id`, `vouching_status`, `variance`) ke Parent Workflow — jangan kembalikan binary data agar RAM file 46 MB langsung dilepas!

## Checklist Selesai Fitur 4
- [ ] Kredensial Google Drive & Sheets aktif tanpa error `401`.
- [ ] Kedua workflow di-export ke `automation/n8n/workflows/` agar tersimpan di Git.
- [ ] Uji 3 file PDF besar berurutan: RAM tetap stabil dan hasil masuk ke Google Sheets + callback ke `apps/web`.
