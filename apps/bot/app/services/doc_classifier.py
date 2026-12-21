"""
TODO: Implementasikan Lightweight Page Classifier untuk Bundle PDF Multi-Dokumen (CPU-only).

Kasus nyata KAP:
Dalam 1 file PDF klien untuk transaksi pembelian (akun Inventory), bisa berisi 7 jenis dokumen sekaligus:
Invoice, Faktur Pajak, Purchase Order, Request Order, BAST, Agreement, Delivery Order.
Jika auditor hanya memilih ["invoice", "faktur_pajak", "purchase_order"], classifier ini menandai
halaman lain sebagai SKIPPED agar:
1. Kertas Kerja Audit (KKA) hanya mencatat 3 dokumen yang diminta auditor.
2. Proses OCR di laptop Core 5 120U (tanpa GPU) jauh lebih cepat karena tidak memproses halaman yang tidak dibutuhkan.

Rencana fungsi:
- classify_page_text(page_text: str) -> DocumentType
- filter_pages_for_vouching(pages: list[dict], selected_doc_types: list[DocumentType]) -> dict
"""
