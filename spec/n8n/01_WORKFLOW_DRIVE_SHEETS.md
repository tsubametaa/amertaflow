# [n8n] Workflow Otomasi Google Drive (16–46 MB) ↔ FastAPI ↔ Google Sheets

> **Target Folder Kode:** `automation/n8n/`  
> **Referensi Terverifikasi Context7 (`/n8n-io/n8n-docs`):**
> - Self-hosting via npm (`n8n 2.50.17` sudah terinstall), `N8N_DEFAULT_BINARY_DATA_MODE=filesystem`, `N8N_PAYLOAD_SIZE_MAX=100`
> - `Loop Over Items` (`Batch Size: 1`) + `Execute Sub-workflow` & `Execute Sub-workflow Trigger` (v1.2 di n8n 2.23+ menggabungkan hasil setiap iterasi!)
> - `HTTP Request` (`Body Content Type: Form-Data` + `Parameter Type: n8n Binary File` + `Options → Timeout: 120000` ms)
> - `Google Drive Download`, `Google Sheets Get Row(s)` (`Return All Matches`), `Compare Datasets` (`Include Both Versions`), `Append or Update Row`

## Tujuan Modul n8n
Menghubungkan **Google Drive** (kumpulan file PDF 16–46 MB / 33–94 halaman, 1 file = 1 sampel), **FastAPI (`apps/bot`)**, **Google Sheets (PBC & KKA)**, dan **TanStack Start (`apps/web`)** secara hemat RAM di laptop standar.

---

## 1. Setup Kredensial Google OAuth2 (Gratis, Tanpa Kartu Kredit)

1. Buka Google Cloud Console (`https://console.cloud.google.com`) → buat Project baru.
2. **APIs & Services → Library** → aktifkan **Google Drive API** *(wajib agar tidak kena `401 unauthorized`)* dan **Google Sheets API**.
3. **OAuth consent screen** → pilih **External** → tambahkan email Gmail lu di **Test users**.
4. **Credentials → Create Credentials → OAuth client ID (Web application)** → isi Redirect URI: `http://localhost:5678/rest/oauth2-credential/callback`.
5. Masukkan **Client ID & Secret** ke **n8n → Credentials** untuk **Google Drive OAuth2 API** dan **Google Sheets OAuth2 API**.
   *(Catatan Service Account: jika memakai Service Account, folder Drive wajib di-Share manual ke email Service Account tersebut.)*

---

## 2. Menjalankan n8n Mode File Besar (PowerShell)

```powershell
$env:N8N_DEFAULT_BINARY_DATA_MODE = "filesystem"
$env:N8N_PAYLOAD_SIZE_MAX = "100"
n8n start
```

---

## 3. Arsitektur Wajib 2 Workflow (Parent + Sub-workflow — Hemat RAM!)

Sesuai dokumentasi *Reduce Memory Consumption* & *Sub-workflow Data Flow* Context7 (`/n8n-io/n8n-docs`):
- Saat **Workflow A (Parent)** memanggil **Workflow B (Sub-workflow)** lewat `Execute Sub-workflow` (source: `Database` → `From list`), field input dari `Execute Sub-workflow Trigger` (*"When executed by another node"*) otomatis muncul untuk di-map.
- **Node terakhir di Workflow B** adalah data yang dikembalikan ke Workflow A — maka wajib akhiri Workflow B dengan node **`Edit Fields (Set)`** (beri label **`Return`**) yang **hanya mengembalikan JSON kecil (~1 KB)** agar memori file binary 46 MB langsung dilepas!
- Pada **n8n v2.23+ (termasuk versi terinstall `2.50.17`)**, trigger sub-workflow v1.2 otomatis mengembalikan item dari setiap iterasi loop, sehingga Parent otomatis menerima ringkasan semua file setelah loop selesai!

### Workflow A — Parent (`automation/n8n/workflows/01_vouching_parent.json`)
1. **Webhook** (`Method: POST`, `Path: vouching-start`, `Respond: Using 'Respond to Webhook' node`):
   - Menerima JSON kecil dari `apps/web`: `{ "engagement_id", "drive_folder_id", "account_type", "selected_doc_types" }`.
2. **Google Drive** (`Search` di `drive_folder_id`, filter `application/pdf`).
3. **Code Node (JavaScript)** — Ekstrak nomor sampel dari nama file (mis. `33 SIJA - PEMBELIAN.pdf` → `sample_no = "33"`):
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
4. **Loop Over Items** (`Batch Size: 1`) → **Execute Sub-workflow** memanggil Workflow B (`02_vouching_single_file`).
5. **Respond to Webhook**: kembalikan ringkasan semua file yang diproses ke `apps/web`.

### Workflow B — Sub-workflow (`automation/n8n/workflows/02_vouching_single_file.json`)
1. **Execute Sub-workflow Trigger** (*When executed by another node* — definisikan tipe field input: `file_id`, `sample_no`, `account_type`, `selected_doc_types`, `drive_url`, `engagement_id`).
2. **Google Drive** (`Resource: File`, `Operation: Download`, `File: By ID` = `{{ $json.file_id }}`, `Options → Put Output File in Field: data`).
3. **HTTP Request** → `POST http://127.0.0.1:8000/api/v1/ocr/vouch-bundle`:
   - `Headers`: `X-Internal-Token`
   - `Options → Timeout`: **`120000`** *(120 detik dalam milidetik agar PDF 94 halaman di CPU tidak timeout)*
   - `Body Content Type`: **`Form-Data`** *(wajib `Form-Data`, JANGAN `n8n Binary File` di level atas agar bebas error `415`!)*
   - `Body Parameters`:
     - `Parameter Type: n8n Binary File` → `Name: file`, `Input Data Field Name: data`
     - `Parameter Type: Form Data` → `Name: account_type`, `Value: {{ $json.account_type }}`
     - `Parameter Type: Form Data` → `Name: selected_doc_types`, `Value: {{ JSON.stringify($json.selected_doc_types) }}`
     - `Parameter Type: Form Data` → `Name: sample_id`, `Value: {{ $json.sample_no }}`
4. **Google Sheets** (`Operation: Get Row(s)`): **WAJIB aktifkan `Options → When Filter Has Multiple Matches → Return All Matches`** (deteksi *double booking*!).
5. **Compare Datasets** (`When There Are Differences: Include Both Versions`) + **Code Node (JS)** untuk hitung `variance` & status audit.
6. **Google Sheets** (`Operation: Append or Update Row`, `Mapping Column Mode: Map Each Column Manually`, `Column to Match On: sample_id`).
7. **HTTP Request (Callback ke `apps/web`)** → `POST http://127.0.0.1:3000/api/webhooks/n8n` (header `X-Internal-Token`).
8. **Edit Fields (Set) — Label: `Return`**: kembalikan **hanya** `{ sample_id, vouching_status, variance }` (~1 KB, tanpa binary data!).

## Checklist Selesai Modul n8n
- [ ] Kredensial Google Drive & Sheets aktif tanpa `401`.
- [ ] Kedua workflow di-export ke `automation/n8n/workflows/`.
- [ ] Uji 3 file PDF besar berurutan: RAM stabil & hasil masuk ke Google Sheets + callback `apps/web`.
