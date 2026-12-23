# [AI 03] Klasifikasi Halaman & Selective Multi-Document Filter

> **Target Kode:** `apps/bot/app/services/ocr/triage.py` & `apps/bot/app/services/ocr/classifier.py`
> **Menutup Celah:** #5 (tiap akun dokumennya berbeda) & #6 (auditor pilih sendiri dokumen seperti Invoice, PO, Faktur Pajak saja dari 1 file PDF gabungan berisi puluhan halaman).
> **Referensi Terverifikasi Context7:** `RapidOCR` (`/rapidai/rapidocr` -> `RapidOCROutput.boxes`, `txts`, `scores`) & `PyMuPDF` (`/pymupdf/pymupdf`).

---

## 1. Masalah Nyata yang Ditemukan pada File Sampel KAP (87 Halaman)

Dari hasil profil anonim berkas nyata (`25 SIJA - PEMBELIAN.pdf`):
1. **Tabrakan Keyword Antar Dokumen (False Positive Trap)**:
   - Halaman **Invoice** hampir selalu mencantumkan kolom referensi `"PO No."` / `"P.O."`.
   - Halaman **Surat Jalan** juga mencantumkan `"P.O."` dan `"Pembayaran"`.
   - Jika classifier hanya mengecek `"PO NO" in text`, maka **Invoice dan Surat Jalan akan salah diklasifikasikan sebagai Purchase Order!**
2. **Orientasi Campuran Portrait & Landscape**:
   - Lebih dari separuh halaman (51 dari 87 halaman) berdimensi landscape (`842x595`), sisanya portrait (`595x842`), dengan sebagian halaman berbentuk slip kecil/ringkas atau hasil scan miring.
3. **Dokumen Multi-Halaman (Continuation Page)**:
   - Satu Invoice atau PO bisa sepanjang 2-3 halaman: halaman 1 punya judul besar, halaman 2 hanya lanjutan baris tabel + baris `GRAND TOTAL`.

---

## 2. Algoritma Klasifikasi Berbasis Title-Zone + Box Height (`classifier.py`)

Solusinya memanfaatkan koordinat poligon **`RapidOCROutput.boxes`** (4 titik `(x, y)` per baris teks dari RapidOCR) untuk membedakan **Judul Dokumen Utama** vs **Label Field Metadata**:

### A. Tiga Lapisan Bobot Skor per Halaman
Untuk setiap baris teks `(box, txt, score)` pada hasil triage:
1. Hitung posisi vertikal relatif `y_rel = y_min / crop_height` dan tinggi huruf relatif `h_rel = (y_max - y_min) / median_box_height`.
2. **Bonus Title-Zone (`x2.5` bobot)**: jika `h_rel >= 1.25` (font lebih besar dari teks tabel biasa) **atau** teks berdiri sendiri sebagai judul pendek (`len(txt.split()) <= 4`) di posisi atas (`y_rel <= 0.55`).
3. **Pisahkan Strong Title Keywords vs Weak Reference Keywords**:
   - `strong_title` (+10 poin, dikali 2.5 bila di Title-Zone): judul resmi dokumen.
   - `supporting_cue` (+3 poin): ciri struktur khas dokumen tersebut.
   - `negative_guard` (-15 poin): mencegah tabrakan (contoh: jika ketemu `"FAKTUR PAJAK"`, skor `invoice` langsung dipotong -15; jika ketemu `"SURAT JALAN"` di Title-Zone, skor `purchase_order` dari field `"PO No"` diabaikan!).

### B. Kamus Aturan per Jenis Dokumen (`DOC_RULES`)

| `DocumentType` | Strong Title Keywords (+10) | Supporting Cues (+3) | Negative Guard (-15) |
| :--- | :--- | :--- | :--- |
| **`faktur_pajak`** | `FAKTUR PAJAK`, `KODE DAN NOMOR SERI FAKTUR PAJAK`, `E-FAKTUR` | `PENGUSAHA KENA PAJAK`, `DASAR PENGENAAN PAJAK`, `PPN =` | - |
| **`purchase_order`** | `PURCHASE ORDER`, `ORDER PEMBELIAN`, `SURAT PESANAN` | `SHIP TO`, `VENDOR`, `DELIVERY DATE`, `TERM OF PAYMENT` | Judul `INVOICE`, `SURAT JALAN`, `DELIVERY ORDER`, `FAKTUR PAJAK` |
| **`invoice`** | `INVOICE`, `COMMERCIAL INVOICE`, `FAKTUR PENJUALAN`, `TAGIHAN`, `NOTA TAGIHAN` | `BILL TO`, `DUE DATE`, `GRAND TOTAL`, `SUBTOTAL`, `PPN` | `FAKTUR PAJAK`, `PROFORMA INVOICE`, `SURAT JALAN` |
| **`delivery_order`** | `SURAT JALAN`, `DELIVERY ORDER`, `PACKING LIST` | `NO. POLISI`, `SUPIR`, `PENGIRIM`, `DITERIMA OLEH` | `FAKTUR PAJAK`, `INVOICE` |
| **`bast`** | `BERITA ACARA SERAH TERIMA`, `BAST`, `BERITA ACARA PEMERIKSAAN` | `PIHAK PERTAMA`, `PIHAK KEDUA`, `MENYERAHKAN` | - |
| **`request_order`** | `PURCHASE REQUEST`, `REQUEST ORDER`, `PERMINTAAN PEMBELIAN`, `PR NO` | `REQUESTED BY`, `DEPARTMENT`, `NEEDED DATE` | `PURCHASE ORDER`, `INVOICE` |
| **`agreement`** | `PERJANJIAN`, `AGREEMENT`, `KONTRAK KERJA`, `MEMORANDUM OF UNDERSTANDING` | `PASAL 1`, `PASAL 2`, `PARA PIHAK` | - |
| **`bank_statement`** | `BUKTI TRANSFER`, `REKENING KORAN`, `BUKTI PEMBAYARAN`, `PAYMENT VOUCHER`, `BUKTI KAS KELUAR`, `BUKTI BANK KELUAR` | `NO. REKENING`, `BENEFICIARY`, `BI-FAST`, `RTGS`, `LLG` | `FAKTUR PAJAK` |

---

## 3. Aturan Continuation Page & Fail-Safe Audit

Setelah seluruh halaman (1..N) diklasifikasikan di Stage-1:
1. **Keputusan Skor**:
   - Skor tertinggi `>= 10` dan selisih dengan kandidat kedua `>= 5` -> label pasti (`invoice`, `faktur_pajak`, `purchase_order`, dll.).
   - Skor `0` dan tidak ada judul baru, tetapi halaman mengandung pola angka/tabel (`SUBTOTAL`, `TOTAL`, baris angka ribuan) -> `no_new_header`.
   - Skor `0` dan teks sangat sedikit (`< 20` karakter setelah fallback rotasi) -> `unclassified_check`.
2. **Aturan Continuation Page**:
   - Jika halaman `i` bertipe `no_new_header` dan halaman `i-1` bertipe dokumen yang **dipilih auditor** (mis. `invoice` atau `purchase_order`), halaman `i` otomatis mewarisi label halaman `i-1` (maksimal beruntun 5 halaman agar lampiran panjang tidak ikut terseret).
3. **Selective Filter (Menutup Celah #6)**:
   - Hanya halaman dengan label di dalam `selected_doc_types` pilihan auditor (mis. `["invoice", "faktur_pajak", "purchase_order"]`) yang diteruskan ke **Stage-2 Deep OCR**.
   - Halaman berlabel di luar `selected_doc_types` (mis. `delivery_order`, `bast`, `agreement`, `request_order`, `bank_statement`) langsung ditandai `SKIPPED` (tidak di-OCR penuh dan tidak masuk tabel utama KKA).
   - **Fail-Safe Konservatif**: halaman `unclassified_check` (buram/tidak terbaca di triage) **tidak dibuang diam-diam**, melainkan dicatat di `review_pages` dan ikut dimasukkan ke lampiran Mini-PDF agar auditor bisa memeriksa sekilas secara manual.

---

## 4. Menangani Penyusunan Berantakan (Urutan Acak & Multi-Nota dalam 1 Halaman)

Dalam praktik harian KAP, berkas scan klien sering disusun tidak konsisten. Classifier menerapkan 3 aturan tahan banting berikut:

1. **Order-Agnostic Grouping**:
   - Sistem **tidak pernah mengasumsikan urutan dokumen baku** (mis. Hal. 1 Invoice, Hal. 2-15 Surat Jalan, Hal. 16 Faktur Pajak, Hal. 40 PO, Hal. 41 sambungan Invoice).
   - Seluruh halaman yang lolos filter dikelompokkan berdasarkan `DocumentType` dan disatukan lewat nomor referensi silang (`invoice_no`, `po_no`, `nsfp`) pada tahap parsing & validasi.
2. **Guard Continuation Page**:
   - Pewarisan label `no_new_header` dari halaman `i-1` dihentikan otomatis bila terjadi perubahan orientasi kertas drastis (portrait <-> landscape), kecuali struktur kolom/header tabel terbukti masih konsisten dengan halaman sebelumnya.
3. **Multi-Slip per Halaman (`page.get_image_info()`)**:
   - Jika dalam 1 halaman A4 ditemukan `>= 2` gambar scan terpisah yang masing-masing luasnya `>= 12%` dari luas halaman (kasus umum: 2 nota/slip kecil ditempel berdampingan di 1 lembar scan), setiap `bbox` gambar diproses dan diklasifikasikan secara independen agar jenis dokumen dan nominalnya tidak tercampur.
