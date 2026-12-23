# Indeks Implementation Plan AI Python (`spec/ai/` -> `apps/bot/`)

Panduan teknis menyeluruh untuk membangun mesin **AI, Big Data Analytics, dan Selective Offline OCR** di `apps/bot` (FastAPI Python 3.12). Dirancang khusus agar:
- Menutup **seluruh 8 celah audit KAP** (materialitas auditor, otomasi sampling + vouching, prioritas dokumen tidak lengkap, multi-akun, selective multi-document, dan anti-kebocoran data klien ke publik).
- Tahan banting pada berkas nyata KAP berukuran **16-46 MB (33-94 halaman scan campuran portrait dan landscape)** di laptop standar **Intel Core 5 120U tanpa GPU**.
- Struktur folder rapi, penamaan `snake_case` konsisten, dan setiap file maksimal **300 baris** (jauh di bawah batas 400 baris).

> **Referensi Terverifikasi Context7:**
> `FastAPI` (`/websites/fastapi_tiangolo`) | `MotherDuck` (`/websites/motherduck`) | `DuckDB` (`/duckdb/duckdb-python`) | `SciPy` (`/scipy/scipy`) | `scikit-learn` (`/websites/scikit-learn_stable`) | `PyMuPDF` (`/pymupdf/pymupdf`) | `RapidOCR` (`/rapidai/rapidocr`) | `OpenCV` (`/opencv/opencv`)

---

## 1. Pemetaan 8 Celah Audit ke Modul Spec `spec/ai/`

| Celah Audit yang Ditutup | File Spec Implementasi |
| :--- | :--- |
| **Celah #1, #2, #3, #8**: Otomasi sampling (utamakan sampel material + dokumen tidak lengkap + anomali, baru sedikit sampel acak) & materialitas ditentukan auditor sendiri (SA 320) | **[01_MATERIALITAS_DAN_SAMPLING_MOTHERDUCK.md](01_MATERIALITAS_DAN_SAMPLING_MOTHERDUCK.md)** |
| **Celah #7**: Pencegahan kebocoran data klien ke publik (0% AI cloud, 100% offline in-memory, tanpa log PII) + optimasi kecepatan CPU untuk PDF scan 87+ halaman (portrait & landscape) | **[02_ARSITEKTUR_OCR_OFFLINE_DAN_PRIVASI.md](02_ARSITEKTUR_OCR_OFFLINE_DAN_PRIVASI.md)** |
| **Celah #5, #6**: Tiap akun punya dokumen berbeda; auditor memilih sendiri dokumen (mis. Invoice, Faktur Pajak, PO saja) dari 1 file PDF gabungan berisi puluhan halaman | **[03_KLASIFIKASI_HALAMAN_DAN_SELECTIVE_FILTER.md](03_KLASIFIKASI_HALAMAN_DAN_SELECTIVE_FILTER.md)** |
| Ekstraksi angka per jenis dokumen (Spatial Layout Parser), validasi matematis (`DPP + PPN == Total`), cross-vouching antar dokumen, & ekstraksi **Mini-PDF SA 230** | **[04_PARSER_DOKUMEN_VALIDASI_DAN_MINI_PDF.md](04_PARSER_DOKUMEN_VALIDASI_DAN_MINI_PDF.md)** |
| Kontrak JSON final (Web TanStack Start & n8n), mode async job untuk PDF besar, & rencana unit test `pytest` | **[05_KONTRAK_API_DAN_TESTING_AI.md](05_KONTRAK_API_DAN_TESTING_AI.md)** |

---

## 2. Target Struktur Folder Rapi `apps/bot/` (<= 300 Baris per File)

Setiap domain dipisah ke subpackage sendiri agar folder `services/` tidak menumpuk dan penamaan tetap konsisten (`snake_case`):

```text
apps/bot/
├── app/
│   ├── main.py                     # FastAPI app, lifespan MotherDuck, CORS, include_router
│   ├── config.py                   # Pydantic Settings (baca root .env + optional apps/bot/.env)
│   ├── dependencies.py             # verify_internal_token & get_duckdb_cursor
│   ├── schemas/                    # Kontrak Pydantic per domain (<= 150 baris/file)
│   │   ├── __init__.py
│   │   ├── common.py               # Enum AuditAccountType, DocumentType, ACCOUNT_DOCUMENT_PROFILES
│   │   ├── sampling.py             # MaterialityInput, SamplingRequest, SamplingResponse
│   │   ├── vouching.py             # PageTriageItem, ExtractedDocResult, VouchBundleResponse
│   │   └── integrity.py            # IntegrityVerifyRequest, IntegrityVerifyResponse
│   ├── routers/                    # Tipis: validasi HTTP -> panggil service (<= 120 baris/file)
│   │   ├── __init__.py
│   │   ├── analytics.py            # GET /account-profiles, POST /sample-gl
│   │   ├── ocr.py                  # POST /vouch-bundle, GET /jobs/{job_id}, GET /jobs/{job_id}/mini-pdf
│   │   └── integrity.py            # POST /verify, POST /anchor
│   ├── sql/                        # Kumpulan query DuckDB/MotherDuck per domain & tahap
│   │   ├── __init__.py
│   │   ├── loader.py               # Cache & validasi path/identifier template .sql
│   │   └── sampling/
│   │       ├── ingest/             # create_raw_table, inspect_raw_columns, create_norm_table, drop_temp_table
│   │       └── scoring/            # score_population.sql (materiality & anomaly window functions)
│   └── services/
│       ├── __init__.py
│       ├── sampling/               # [Modul 01] Materialitas & Otomasi Sampling
│       │   ├── __init__.py
│       │   ├── connection.py       # create_parent_duckdb_connection (MotherDuck / lokal)
│       │   ├── materiality.py      # Resolver OM, PM, Clearly Trivial (manual & benchmark)
│       │   ├── anomaly_rules.py    # SQL DuckDB (duplicate, weekend, round, split) + Benford (scipy)
│       │   ├── ml_scorer.py        # IsolationForest (scikit-learn, random_state=42)
│       │   └── sampler.py          # Orkestrator 4 prioritas sampling KAP
│       ├── ocr/                    # [Modul 02-04] Selective Offline OCR & Mini-PDF
│       │   ├── __init__.py
│       │   ├── engine.py           # Singleton RapidOCR (ONNX CPU) + PyMuPDF in-memory renderer
│       │   ├── preprocess.py       # CLAHE contrast, denoise, 90/180/270 rotasi, QRCodeDetector
│       │   ├── triage.py           # Stage-1 Content-BBox Smart Crop (digital vs scan + rotasi)
│       │   ├── classifier.py       # Title-Zone + Box-Height + Negative Rules + Multi-Slip + Continuation
│       │   ├── parsers/            # Parser khusus per jenis dokumen (<= 150 baris/file)
│       │   │   ├── __init__.py
│       │   │   ├── base.py         # Spatial anchor helper, normalisasi Rupiah & tanggal ID
│       │   │   ├── invoice.py      # Ekstrak No Invoice, Tanggal, DPP, PPN, Total, Ref PO
│       │   │   ├── faktur_pajak.py # Ekstrak NSFP, Tanggal, DPP, PPN, Total
│       │   │   ├── purchase_order.py # Ekstrak No PO, Tanggal PO, Qty, Total PO
│       │   │   └── generic.py      # Fallback BAST / DO / Bank Statement saat dipilih auditor
│       │   ├── validator.py        # Math guardrail (DPP+PPN==Total) & cross-doc check
│       │   ├── mini_pdf.py         # Generator Mini-PDF SA 230 di RAM (insert_pdf)
│       │   ├── job_store.py        # In-memory TTL job tracker untuk PDF besar (auto-purge RAM)
│       │   └── pipeline.py         # Orkestrator bundle: triage -> filter -> deep OCR -> mini PDF
│       └── integrity/              # [Lihat spec/blockchain/] IoT 3-Way Match & web3.py
│           ├── __init__.py
│           ├── chain_client.py
│           └── iot_verifier.py
└── tests/
    ├── test_health.py
    ├── test_sampling.py
    ├── test_classifier.py
    ├── test_ocr_parsers.py
    └── test_vouch_pipeline.py
```

---

## 3. Aturan Kerja Migrasi dari Skeleton Saat Ini

Skeleton `apps/bot/app/` saat ini menaruh `schemas/audit.py` dan `services/*.py` secara datar. Saat mulai implementasi:
1. Pecah `schemas/audit.py` ke `schemas/{common,sampling,vouching,integrity}.py` lalu re-export di `schemas/__init__.py` agar import lama tidak patah.
2. Pindahkan `duck_analytics.py` -> `services/sampling/`, `local_ocr.py` + `doc_classifier.py` -> `services/ocr/`, dan `chain_client.py` + `iot_verifier.py` -> `services/integrity/`.
3. Pastikan setiap file Python <= 300 baris dan patuh aturan komentar bersih (`spec/docs/ANTI_SLOP_CODE.md`).
