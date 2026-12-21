"""
TODO: Implementasikan Selective Multi-Document Offline OCR (100% Lokal & In-Memory).

ATURAN KERAHASIAAN DATA KLIEN (Prioritas Keamanan #1 — Kode Etik IAPI & UU PDP):
- ZERO panggilan ke API LLM / Cloud AI publik!
- Proses file 100% di RAM (in-memory) tanpa menyimpan file mentah klien ke folder temp disk.
- JANGAN pernah mencetak/logging teks OCR mentah (NPWP, nominal kontrak, nama vendor) ke console/file log.

Catatan Teknis Terverifikasi Context7:
1. PyMuPDF (/pymupdf/pymupdf):
   - Buka PDF multi-halaman langsung dari bytes di memori:
     `doc = pymupdf.open(stream=raw_bytes, filetype="pdf")`
   - Cek teks tertanam dulu (`page.get_text()`). Jika kosong (scan/foto), render ke PNG bytes di memori:
     `png_bytes = page.get_pixmap(dpi=200).tobytes("png")`
2. RapidOCR 2.x/3.x (/rapidai/rapidocr):
   - Inisialisasi singleton `engine = RapidOCR()` sekali di level module.
   - Terima raw bytes langsung: `output = engine(png_bytes)`
   - Mengembalikan 1 object `RapidOCROutput` (BUKAN tuple `(result, elapse)` seperti v1.x!).

Rencana fungsi:
- extract_bundle_pages_in_memory(raw_bytes: bytes, content_type: str) -> list[dict]
- extract_fields_by_doc_type(doc_type: DocumentType, ocr_output) -> dict
- validate_cross_document_math(extracted_docs: dict) -> dict
"""
