# [AI - Bagian 2] Selective Offline OCR (PDF Campuran 16–46 MB) & Mini-PDF

> **Target Folder Kode:** `apps/bot` (`app/routers/ocr.py`, `app/services/doc_classifier.py`, `app/services/local_ocr.py`)  
> **Referensi Terverifikasi Context7:**
> - **FastAPI Forms + UploadFile** (`/websites/fastapi_tiangolo`)
> - **PyMuPDF In-Memory, `clip`, `csGRAY`, & `insert_pdf`** (`/pymupdf/pymupdf`)
> - **RapidOCR 2.x/3.x (`rapidocr` + `onnxruntime`)** (`/rapidai/rapidocr`)

## Tujuan Modul AI OCR
Memproses **1 file PDF bundle per 1 data sampling** berukuran **16–46 MB (33–94 halaman campuran PDF digital asli + hasil scan foto)** secara **100% lokal (offline) & in-memory** (prioritas keamanan #1: mencegah kebocoran data klien ke publik), lalu **hanya mengekstrak dokumen yang dipilih auditor** (mis. `Invoice`, `Faktur Pajak`, `Purchase Order` saja) serta membuat **Mini-PDF bukti terpilih** untuk review SA 230.

---

## 1. Endpoint Multipart (`apps/bot/app/routers/ocr.py`)

Sudah terpasang memakai pola Context7 (`/websites/fastapi_tiangolo`):
- `POST /api/v1/ocr/vouch-bundle`
- Parameter: `file: Annotated[UploadFile, File()]` + `account_type: Annotated[AuditAccountType, Form()]` + `selected_doc_types: Annotated[str, Form()]` + `sample_id: Annotated[str | None, Form()]`.
- **Aturan Kerahasiaan Wajib**:
  - Baca byte hanya di memori (`raw_bytes = await file.read()`).
  - **DILARANG** menyimpan file mentah klien ke folder temp disk.
  - **DILARANG** mencetak/logging teks OCR mentah (NPWP, harga kontrak, nomor rekening) ke console/log.

---

## 2. Pipeline 2-Tahap (*Two-Stage Mixed PDF Triage*) di `local_ocr.py`

```python
import io
import pymupdf
from rapidocr import RapidOCR

# Singleton di level module (jangan reload model ONNX tiap request!)
_OCR_ENGINE = RapidOCR()


def process_pdf_bundle_in_memory(raw_bytes: bytes, selected_doc_types: list[str]) -> dict:
    # Buka PDF 100% di RAM (tanpa file temp di disk)
    doc = pymupdf.open(stream=raw_bytes, filetype="pdf")
    matched_indices: list[int] = []
    skipped_types: set[str] = set()
    review_indices: list[int] = []
    extracted_pages: list[dict] = []
    last_doc_type: str | None = None

    for idx, page in enumerate(doc):
        # === TAHAP 1: Fast Header Triage (Per Halaman: Digital vs Scan) ===
        digital_text = page.get_text().strip()
        if len(digital_text) >= 30:
            header_text = digital_text[:900]
            is_digital = True
        else:
            is_digital = False
            # Crop HANYA 35% atas halaman, grayscale (csGRAY), alpha=False (hemat RAM ~25% & 10x lebih kecil)
            top_rect = pymupdf.Rect(0, 0, page.rect.width, page.rect.height * 0.35)
            pix = page.get_pixmap(dpi=100, colorspace=pymupdf.csGRAY, clip=top_rect, alpha=False)
            ocr_out = _OCR_ENGINE(pix.tobytes("png"), use_cls=True)  # RapidOCR 2.x/3.x return 1 object RapidOCROutput!
            header_text = " ".join(ocr_out.txts or [])

            # Fallback jika halaman miring 90°/180° sehingga 35% atas kosong
            if len(header_text.strip()) < 10:
                low_pix = page.get_pixmap(dpi=80, colorspace=pymupdf.csGRAY, alpha=False)
                ocr_out = _OCR_ENGINE(low_pix.tobytes("png"), use_cls=True)
                header_text = " ".join(ocr_out.txts or [])

        detected = classify_header(header_text)

        # Continuation Page: jika tidak ada judul baru, ikut jenis dokumen halaman sebelumnya
        if detected == "no_new_header" and last_doc_type in selected_doc_types:
            detected = last_doc_type
        elif detected != "no_new_header":
            last_doc_type = detected

        # Fail-safe audit: halaman ragu-ragu tetap dilampirkan agar tidak buang bukti penting
        if detected == "unclassified_check":
            review_indices.append(idx)
            continue

        # SKIP dokumen tidak dipilih auditor (SJ, BAST, Agreement, RO)
        if detected not in selected_doc_types:
            skipped_types.add(detected)
            continue

        matched_indices.append(idx)

        # === TAHAP 2: Deep Extraction HANYA di Halaman Lolos Seleksi ===
        if is_digital:
            full_text = digital_text
            boxes = []
        else:
            hi_pix = page.get_pixmap(dpi=220, colorspace=pymupdf.csGRAY, alpha=False)
            hi_out = _OCR_ENGINE(hi_pix.tobytes("png"), use_cls=True)
            full_text = "\n".join(hi_out.txts or [])
            boxes = list(zip(hi_out.boxes or [], hi_out.txts or [], hi_out.scores or []))

        extracted_pages.append({
            "page_number": idx + 1,
            "doc_type": detected,
            "source_mode": "digital" if is_digital else "scan_ocr",
            "fields": parse_fields_for_doc_type(detected, full_text, boxes),
        })

    # === BONUS SA 230: Mini-PDF Khusus Halaman Terpilih (46 MB -> ~1-2 MB) ===
    mini_pdf_bytes = build_mini_pdf_in_memory(doc, sorted(set(matched_indices + review_indices)))
    doc.close()

    return {
        "matched_pages": [i + 1 for i in matched_indices],
        "review_pages": [i + 1 for i in review_indices],
        "skipped_doc_types": sorted(skipped_types),
        "extracted_pages": extracted_pages,
        "mini_pdf_size_bytes": len(mini_pdf_bytes),
    }


def build_mini_pdf_in_memory(src_doc: pymupdf.Document, page_indices: list[int]) -> bytes:
    buf = io.BytesIO()
    with pymupdf.open() as mini_doc:
        for p in page_indices:
            mini_doc.insert_pdf(src_doc, from_page=p, to_page=p)
        mini_doc.save(buf)
    return buf.getvalue()
```

---

## 3. Aturan Keyword Classifier (`apps/bot/app/services/doc_classifier.py`)

- **`faktur_pajak`**: `"FAKTUR PAJAK"`, `"KODE DAN NOMOR SERI FAKTUR PAJAK"`, `"PENGUSAHA KENA PAJAK"`, `"DASAR PENGENAAN PAJAK"` *(prioritas tertinggi)*.
- **`purchase_order`**: `"PURCHASE ORDER"`, `"ORDER PEMBELIAN"`, `"P.O. NO"`, `"PO NUMBER"`.
- **`invoice`**: `"INVOICE"`, `"COMMERCIAL INVOICE"`, `"FAKTUR PENJUALAN"`, `"TAGIHAN"` *(kecualikan jika mengandung `"FAKTUR PAJAK"` atau `"PROFORMA"`)*.
- **Dokumen lain (SKIP bila tak dicentang auditor)**: `delivery_order` (`"SURAT JALAN"`, `"DELIVERY ORDER"`), `bast` (`"BERITA ACARA SERAH TERIMA"`, `"BAST"`), `agreement` (`"PERJANJIAN"`, `"AGREEMENT"`, `"PASAL 1"`), `request_order` (`"PURCHASE REQUEST"`, `"REQUEST ORDER"`).
- **`no_new_header`**: halaman lanjutan tabel tanpa judul dokumen baru.
- **`unclassified_check`**: buram/ragu-ragu → tetap masuk lampiran review auditor!

---

## 4. Audit Math Guardrail (Anti-Halusinasi)
- Cek `abs((dpp + ppn) - total) <= 100` pada `invoice` dan `faktur_pajak`.
- Cross-check antar dokumen terpilih (`invoice.total == faktur_pajak.total`, `invoice.po_number == purchase_order.po_number`).
- Jika meleset atau confidence `< 0.90` → set `needs_auditor_review = True`.

## Checklist Selesai Modul AI OCR
- [ ] `doc_classifier.py` akurat memilah Invoice, Faktur Pajak, PO dan meng-skip SJ/BAST/Agreement/RO.
- [ ] Uji 1 PDF campuran 30–90 halaman di Core 5 120U: halaman digital tanpa OCR, halaman non-terpilih tidak di-OCR penuh.
- [ ] Mini-PDF terbentuk di RAM dengan ukuran jauh lebih kecil dari PDF asli.
