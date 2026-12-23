# [AI 04] Spatial Parser per Dokumen, Validasi Matematis & Mini-PDF SA 230

> **Target Kode:** `apps/bot/app/services/ocr/parsers/`, `validator.py`, `mini_pdf.py`, `pipeline.py`
> **Referensi Terverifikasi Context7:** `RapidOCR` (`/rapidai/rapidocr` -> `RapidOCROutput.boxes`, `txts`, `scores`, `to_json()`), `PyMuPDF` (`/pymupdf/pymupdf` -> `insert_pdf` di `io.BytesIO`) & `OpenCV` (`/opencv/opencv` -> `QRCodeDetector`).

---

## 1. Stage-2 Deep Extraction (Hanya Halaman Lolos Seleksi)

Halaman yang lolos filter di `triage.py` + `classifier.py` (umumnya hanya 3-10 halaman dari total 60-94 halaman) diproses dengan akurasi tinggi:
- Jika halaman digital (`len(page.get_text().strip()) >= 30`): gunakan teks + koordinat kata langsung dari `page.get_text("words")` (tanpa OCR).
- Jika halaman scan: render full-page `page.get_pixmap(dpi=200, colorspace=pymupdf.csGRAY, alpha=False)` -> jalankan `_OCR_ENGINE(png_bytes, use_cls=True)` (hanya pada halaman terpilih, sehingga total waktu tetap singkat!).
- Hitung skor rata-rata `avg_confidence = mean(ocr_out.scores)` untuk guardrail review auditor.

---

## 2. Spatial Anchor Parser (`services/ocr/parsers/base.py`)

Daripada bergantung pada Regex mentah yang rapuh terhadap beda template vendor, gunakan **koordinat poligon `boxes`** dari `RapidOCROutput`:
1. Kelompokkan kotak teks ke baris visual (*same visual row*) bila selisih pusat vertikal `|y_center_a - y_center_b| <= 0.6 * median_box_height`, lalu urutkan kiri ke kanan berdasarkan `x_min`.
2. **Fungsi `find_value_near_anchor(rows, anchor_patterns)`**:
   - Cari teks yang cocok dengan label (mis. `GRAND TOTAL`, `TOTAL TAGIHAN`, `JUMLAH`, `DPP`, `PPN`).
   - Prioritas 1: ambil token nilai di sebelah **kanan** pada baris visual yang sama (`x_min > anchor_x_max`).
   - Prioritas 2: jika kanan kosong, ambil token nilai tepat di **bawah** anchor (`x` sejajar pada baris berikutnya).
3. **Normalisasi Format Indonesia (`parse_idr_amount` & `parse_id_date`)**:
   - Tangani format Rupiah Indonesia (`Rp 78.500.000,00` -> `78500000.0`) maupun format internasional (`78,500,000.00` -> `78500000.0`) berdasarkan posisi pemisah 2 digit desimal terakhir.
   - Tangani format tanggal `DD/MM/YYYY`, `DD-MM-YYYY`, `DD MMM YYYY` (Indonesia & Inggris: `Agu`/`Aug`, `Mei`/`May`, `Okt`/`Oct`, `Des`/`Dec`) -> standar ISO `YYYY-MM-DD`.

---

## 3. Target Field per Jenis Dokumen (`services/ocr/parsers/*.py`)

Setiap parser disimpan dalam file terpisah (`<= 150` baris/file) agar mudah dirawat tanpa merusak parser lain:

| File Parser | Field Kunci yang Diekstrak | Catatan Khusus Indonesia |
| :--- | :--- | :--- |
| **`invoice.py`** | `invoice_no`, `invoice_date`, `due_date`, `po_ref_no`, `subtotal_dpp`, `tax_ppn`, `total_amount`, `currency` | Jika `invoice` terdiri dari > 1 halaman (continuation), ambil `invoice_no` dari halaman pertama dan `total_amount` dari halaman terakhir. |
| **`faktur_pajak.py`** | `nsfp` (Nomor Seri Faktur Pajak), `faktur_date`, `dpp`, `ppn`, `total_amount`, `invoice_ref_no`, `qr_payload` | Regex NSFP standar e-Faktur / Coretax (`\d{3}\.\d{3}-\d{2}\.\d{8}` atau 16-17 digit Coretax) + **QR Code Detector (`cv2.QRCodeDetector().detectAndDecode(img)`)** pada pojok Faktur Pajak; bila QR terbaca, gunakan payload/metadata QR untuk mengunci nomor seri & identitas faktur tanpa risiko typo OCR. |
| **`purchase_order.py`** | `po_no`, `po_date`, `total_amount`, `total_qty`, `currency` | Ambil total PO & jumlah kuantitas untuk 3-way match ke Invoice & log IoT. |
| **`generic.py`** | `doc_ref_no`, `doc_date`, `total_amount`, `notes` | Dipakai bila auditor mencentang dokumen tambahan (`bast`, `delivery_order`, `bank_statement`, `agreement`, `request_order`). |

---

## 4. Audit Math Guardrail, Cross-Doc Reconciliation & Token-Level Confidence Gate (`validator.py`)

Target rekayasa sistem ini adalah **Zero Silent Misread** (tidak ada satu pun angka salah baca yang lolos diam-diam sebagai `VOUCHED_CLEAN` ke KKA). Semua angka hasil ekstraksi wajib lolos 4 cek deterministik:

1. **Cek Aritmetika Internal (per Dokumen)**:
   - Pada `invoice` dan `faktur_pajak`: jika `dpp`, `ppn`, dan `total` ketiganya terbaca, cek `abs((dpp + ppn) - total) <= 100` (toleransi pembulatan Rupiah Rp 100).
   - Jika meleset -> `math_valid = False` & `needs_auditor_review = True` dengan alasan `MATH_MISMATCH_DPP_PPN_TOTAL`.
2. **Cek Kelengkapan Dokumen Pilihan Auditor**:
   - Bandingkan `selected_doc_types` dengan jenis dokumen yang benar-benar ditemukan.
   - Jika ada yang hilang (mis. auditor pilih `["invoice", "faktur_pajak", "purchase_order"]`, tapi `faktur_pajak` tidak ada di bundle 87 halaman) -> `missing_requested_doc_types = ["faktur_pajak"]` & status `INCOMPLETE_REQUIRED_DOC`.
3. **Cross-Document Reconciliation (Saling Koreksi Antar Dokumen)**:
   - Jika `invoice` dan `faktur_pajak` keduanya dipilih & ditemukan -> rekonsiliasi `invoice.total_amount` vs `faktur_pajak.total_amount` dan `invoice.dpp` vs `faktur_pajak.dpp`.
   - Jika `purchase_order` juga dipilih -> cek kecocokan `invoice.po_ref_no == purchase_order.po_no` dan bandingkan `invoice.total_amount` vs `purchase_order.total_amount`.
   - Jika 1 angka di satu dokumen terkena noda stempel/coretan (`field_confidence < 0.90`), sistem memanfaatkan rumus `DPP + PPN` serta angka dokumen pendamping (`Invoice <-> Faktur Pajak <-> PO`) untuk membedakan **noise stempel** vs **selisih material nyata** tanpa menebak diam-diam.
4. **Token-Level Confidence Gate & Visual BBox Crop**:
   - Simpan `field_confidence` dan `field_bbox` (koordinat piksel dari `RapidOCROutput.boxes`) khusus untuk setiap field angka/nomor kritis (`dpp`, `ppn`, `total_amount`, `invoice_no`, `po_no`, `nsfp`).
   - Setiap field kritis dengan `field_confidence < 0.90`, `avg_confidence < 0.88`, atau konflik antar-dokumen **dilarang** berstatus `VOUCHED_CLEAN`; sistem wajib memberi flag `LOW_FIELD_CONFIDENCE` -> `needs_auditor_review = True` beserta `field_bbox` agar UI web menampilkan potongan gambar (crop) tepat pada angka yang meragukan untuk verifikasi cepat auditor.

---

## 5. Ekstraksi Mini-PDF Bukti SA 230 (`mini_pdf.py`)

Menggunakan `Document.insert_pdf()` di memori (`io.BytesIO`, terverifikasi Context7 `/pymupdf/pymupdf`):

```python
import io
import pymupdf

def build_mini_pdf_bytes(src_doc: pymupdf.Document, page_indices: list[int]) -> bytes:
    """Bangun PDF ringkas di RAM khusus halaman terpilih + halaman review auditor."""
    unique_sorted = sorted(set(i for i in page_indices if 0 <= i < len(src_doc)))
    if not unique_sorted:
        return b""
    buf = io.BytesIO()
    with pymupdf.open() as mini_doc:
        for idx in unique_sorted:
            mini_doc.insert_pdf(src_doc, from_page=idx, to_page=idx)
        # garbage=4 & deflate=True memangkas ukuran file scan secara signifikan
        mini_doc.save(buf, garbage=4, deflate=True)
    return buf.getvalue()
```

Manfaat langsung bagi auditor: berkas 87 halaman (42 MB) menyusut menjadi **Mini-PDF 4-10 halaman (~1-3 MB)** yang hanya berisi dokumen pilihan auditor (plus halaman `unclassified_check` bila ada), sehingga senior/partner bisa langsung review dan *sign-off* (SA 230) tanpa scroll puluhan halaman lampiran.
