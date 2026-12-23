# [AI 05] Kontrak API Final, Async Job & Rencana Testing AI

> **Target Kode:** `apps/bot/app/routers/ocr.py`, `apps/bot/app/services/ocr/job_store.py`, `apps/bot/tests/`
> **Referensi Terverifikasi Context7:** `FastAPI` (`/websites/fastapi_tiangolo` -> `BackgroundTasks`, `UploadFile`, `Form`, `Response`)

---

## 1. Mengapa Perlu Mode Sync + Async Job untuk PDF 42-46 MB?

File scan padat 87-94 halaman (100% scan seperti `25 SIJA - PEMBELIAN.pdf`) di CPU Intel Core 5 120U bisa memakan waktu **40-150 detik** tergantung kepadatan teks per halaman. Agar request dari **TanStack Start (`apps/web`)** dan **n8n** tidak pernah putus timeout:

- **Mode Default (`async_mode=false`, untuk file <= 20 halaman atau via n8n dengan `Timeout: 180000` ms)**:
  - `POST /api/v1/ocr/vouch-bundle` langsung mengembalikan JSON hasil lengkap (`200 OK`).
- **Mode Background Job (`async_mode=true`, direkomendasikan untuk file 30-94 halaman)**:
  1. `POST /api/v1/ocr/vouch-bundle?async_mode=true` memvalidasi input, menyimpan job di `job_store.py` (RAM dengan **TTL 15 menit lalu auto-purge** agar tidak menimbun data klien di memori!), lalu mengembalikan `202 Accepted` + `{ "job_id": "...", "status": "processing" }`.
  2. Client (UI web atau n8n `Wait` + `HTTP Request` loop) memantau **`GET /api/v1/ocr/jobs/{job_id}`** sampai `status == "completed"` (dengan field progres `processed_pages / total_pages` agar UI bisa menampilkan progress bar nyata!).
  3. Mini-PDF hasil ekstraksi bisa diunduh sekali lewat **`GET /api/v1/ocr/jobs/{job_id}/mini-pdf`** (`media_type="application/pdf"`), lalu dihapus dari RAM setelah TTL berakhir.

---

## 2. Kontrak JSON Response Final (`VouchBundleResponse`)

Semua layanan (`apps/web`, `n8n`, Google Sheets) membaca format seragam ini:

```json
{
  "status": "completed",
  "sample_id": "25",
  "account_type": "inventory",
  "requested_doc_types": ["invoice", "faktur_pajak", "purchase_order"],
  "file_meta": {
    "filename": "25 SIJA - PEMBELIAN.pdf",
    "total_pages": 87,
    "digital_pages": 0,
    "scanned_pages": 87,
    "sha256_hash": "<64-char-hex>",
    "processed_in_memory_only": true,
    "elapsed_seconds": 38.4
  },
  "triage_summary": {
    "matched_pages": [1, 2, 3, 14],
    "review_pages": [6, 9],
    "skipped_page_count": 81,
    "found_doc_types": ["invoice"],
    "skipped_doc_types": ["delivery_order", "bank_statement"],
    "missing_requested_doc_types": ["faktur_pajak", "purchase_order"]
  },
  "extracted_documents": {
    "invoice": [
      {
        "doc_index": 1,
        "pages": [1, 2],
        "fields": {
          "invoice_no": "INV-XXX",
          "invoice_date": "2026-08-18",
          "po_ref_no": "PO-XXX",
          "subtotal_dpp": 70720721.0,
          "tax_ppn": 7779279.0,
          "total_amount": 78500000.0
        },
        "avg_confidence": 0.94,
        "math_valid": true
      }
    ]
  },
  "document_totals": {
    "invoice": 78500000.0
  },
  "validation": {
    "vouching_status": "INCOMPLETE_REQUIRED_DOC",
    "needs_auditor_review": true,
    "audit_flags": ["MISSING_FAKTUR_PAJAK", "MISSING_PURCHASE_ORDER", "UNCLASSIFIED_PAGES_PRESENT"]
  },
  "mini_pdf": {
    "available": true,
    "page_count": 6,
    "size_bytes": 1482010,
    "download_path": "/api/v1/ocr/jobs/<job_id>/mini-pdf"
  }
}
```

---

## 3. Rencana Unit & Integration Testing (`apps/bot/tests/`)

Jalankan selalu dari `apps/bot` dengan `.\.venv\Scripts\python.exe -m pytest -v`:

| File Test | Yang Diuji |
| :--- | :--- |
| **`test_health.py`** | Health check, auth guard `X-Internal-Token`, profil akun, & kontrak endpoint (sudah ada, 4/4 PASSED). |
| **`test_sampling.py`** | (a) `MaterialityInput` mode manual vs kalkulator menolak `PM > OM`; (b) 100% item `>= PM` dan `missing_doc_count > 0` masuk sampel; (c) `additional_random_sample_size` tepat sesuai parameter; (d) `IsolationForest` menghasilkan skor identik pada 2 kali run (`random_state=42`); (e) `run_benford_test` mendeteksi angka buatan seragam (`p_value < 0.05`). |
| **`test_classifier.py`** | (a) Halaman Invoice yang menyebut `"PO No: 123"` tetap terklasifikasi `invoice`, bukan `purchase_order`; (b) Halaman Surat Jalan yang menyebut `"P.O."` & `"Pembayaran"` tetap terklasifikasi `delivery_order`; (c) Halaman `"FAKTUR PAJAK"` tidak pernah tertukar dengan `invoice`; (d) Continuation page mewarisi label sebelumnya; (e) Halaman buram/kosong masuk `unclassified_check`. |
| **`test_ocr_parsers.py`** | (a) `parse_idr_amount` menangani `Rp 1.250.000,00`, `1,250,000.50`, dan `1250000`; (b) `parse_id_date` menangani nama bulan Indonesia (`Agu`, `Mei`, `Okt`, `Des`); (c) `validator.py` menyalakan `needs_auditor_review=True` bila `DPP + PPN != Total`. |
| **`test_vouch_pipeline.py`** | Uji end-to-end dengan PDF sintetik multi-halaman (campuran halaman digital + gambar scan buatan Pillow di RAM): verifikasi halaman non-terpilih di-skip, Mini-PDF hanya berisi halaman terpilih + review, dan nol file temp tertulis ke disk. |

---

## 4. Urutan Implementasi Python Paling Cepat & Minim Bug

1. **Tahap 1**: Pecah `schemas/audit.py` -> `schemas/{common,sampling,vouching,integrity}.py` (pastikan `test_health.py` tetap 4/4 PASSED).
2. **Tahap 2**: Implementasikan `services/sampling/*` + `tests/test_sampling.py` (uji langsung dengan dataset GL 50k di MotherDuck / DuckDB lokal).
3. **Tahap 3**: Implementasikan `services/ocr/{engine,triage,classifier}.py` + `tests/test_classifier.py` (verifikasi langsung pada file lokal `docs/25 SIJA - PEMBELIAN.pdf` secara anonim di laptop!).
4. **Tahap 4**: Implementasikan `services/ocr/parsers/*`, `validator.py`, `mini_pdf.py`, `pipeline.py`, `job_store.py` + `tests/test_ocr_parsers.py` & `tests/test_vouch_pipeline.py`.
5. **Tahap 5**: Sambungkan ke `apps/web` dan `automation/n8n`.
