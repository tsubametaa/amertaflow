# [AI 02] Arsitektur OCR 100% Offline, Privasi Data & Optimasi CPU

> **Target Kode:** `apps/bot/app/services/ocr/engine.py`, `preprocess.py` & `triage.py`
> **Menutup Celah:** #7 (kekhawatiran utama: kebocoran data klien ke publik) + hasil profil empiris berkas nyata 87 halaman (42 MB) di CPU tanpa GPU.
> **Referensi Terverifikasi Context7:** `PyMuPDF` (`/pymupdf/pymupdf`), `RapidOCR` (`/rapidai/rapidocr`) & `OpenCV` (`/opencv/opencv`).

---

## 1. Kontrol Anti-Kebocoran Data Klien (Prioritas Keamanan #1)

Seluruh pemrosesan berkas audit di `apps/bot` wajib mematuhi 5 pagar keras:

1. **Zero Cloud AI / Zero Outbound Network**: model `RapidOCR` (`PP-OCRv6_det_small.onnx`, `ch_ppocr_mobile_v2.0_cls_mobile.onnx`, `PP-OCRv6_rec_small.onnx`) sudah tersimpan lokal di `.venv\Lib\site-packages\rapidocr\models\`. Tidak ada satu byte pun foto/PDF yang keluar ke internet.
2. **100% In-Memory (RAM Only)**:
   - FastAPI membaca unggahan lewat `raw_bytes = await file.read()`.
   - PyMuPDF membuka langsung dari memori: `pymupdf.open(stream=raw_bytes, filetype="pdf")`.
   - Render halaman memakai `pix.tobytes("png")` di memori, **dilarang** menulis `pix.save(...)` atau file temp ke disk.
3. **Zero PII in Logs**: dilarang keras `print()` atau `logger.info()` teks hasil OCR (nama PT, NPWP, nomor rekening, harga kontrak). Log hanya boleh mencatat metrik anonim (`sample_id`, `page_count`, `elapsed_seconds`, `doc_type`).
4. **Auto-Purge RAM (TTL)**: jika memakai `job_store.py` (mode async untuk PDF besar), hasil ekstraksi dan byte Mini-PDF wajib otomatis dihapus dari memori setelah **15 menit** (atau segera setelah diunduh).
5. **Batas Ukuran Upload**: pasang guard batas maksimum ukuran PDF (default `100 MB` via env `MAX_PDF_UPLOAD_MB`) agar server lokal tidak kehabisan RAM.

---

## 2. Temuan Empiris dari Profil Anonim Berkas Nyata (`25 SIJA - PEMBELIAN.pdf`)

Pengujian lokal pada berkas nyata 87 halaman (42 MB), termasuk 8 halaman tersebar (`P1, P4, P6, P9, P21, P46, P71, P87`) pada `dpi=160` grayscale, mengungkap 5 fakta penting yang menentukan desain `engine.py`, `preprocess.py`, & `triage.py`:

| Fakta Lapangan | Dampak Teknis | Solusi di `apps/bot` |
| :--- | :--- | :--- |
| **Skor confidence OCR sangat tinggi (`avg_conf` 0,951 s.d. 0,988; `p10_conf` 0,854 s.d. 0,972)** pada teks cetak/scan | Sebagian besar halaman sudah bersih tanpa preprocessing berat. | Jalankan preprocessing OpenCV **secara adaptif saja** bila `p10_conf < 0.85` atau `boxes == 0` agar CPU tetap cepat. |
| **87/87 halaman scan dengan 2 layer gambar per halaman**: `img0 (564x64)` (banner/header scanner) + `img1` (scan dokumen utama) | Pada halaman slip seperti `P6` & `P9`, dokumen utama berada di tengah/bawah kanvas A4 sehingga crop `30%` atas `page.rect` menghasilkan `0` box, padahal isi aslinya terbaca 53-62 box (`0,968-0,988`). | Pakai **Content-BBox Smart Crop** via `page.get_image_info()`: cari `bbox` gambar terbesar lalu crop `38%` atas dari `bbox` konten tersebut, bukan dari margin kosong A4. |
| **51 halaman landscape (`842x595`) + 36 portrait (`595x842`)** | Berpotensi mengandung halaman miring 90/180/270 derajat atau margin atas kosong. | Fallback otomatis **4-Way Orientation Recovery** (`0 / 90 / 180 / 270` derajat) bila box vertikal atau `avg_conf < 0.75`. |
| **Halaman padat memiliki 90-137 text box di area atas** | Mengenali 137 box di Stage-1 memakan ~2,6-3,2 detik/halaman (`~4 menit` untuk 87 hal.). | **Triage Box Cap**: deteksi box dulu (`use_det=True, use_rec=False`), pilih maksimal **25 box teratas/terbesar**, lalu jalankan rec hanya pada area header tersebut. |
| **Pemrosesan 87 halaman di CPU Core 5 120U tetap butuh > 30 detik** | Request HTTP sinkron berisiko timeout di browser atau n8n. | Sediakan **`async_mode=true`** (`202 Accepted` + progress `processed_pages / total_pages`) + `n8n` `Timeout: 180000` ms. |

---

## 3. Desain `services/ocr/engine.py` (Singleton & Thread-Safe CPU)

```python
import threading
import pymupdf
from rapidocr import RapidOCR

_ENGINE_LOCK = threading.Lock()
_OCR_SINGLETON: RapidOCR | None = None


def get_ocr_engine() -> RapidOCR:
    """Inisialisasi model ONNX sekali per proses (hemat RAM & waktu load ~2 detik)."""
    global _OCR_SINGLETON
    if _OCR_SINGLETON is None:
        with _ENGINE_LOCK:
            if _OCR_SINGLETON is None:
                _OCR_SINGLETON = RapidOCR()
    return _OCR_SINGLETON


def render_page_png(
    page: pymupdf.Page,
    dpi: int,
    top_ratio: float | None = None,
) -> bytes:
    """Render halaman (atau potongan atas) ke PNG grayscale in-memory tanpa alpha."""
    clip = None
    if top_ratio is not None:
        clip = pymupdf.Rect(0, 0, page.rect.width, page.rect.height * top_ratio)
    pix = page.get_pixmap(dpi=dpi, colorspace=pymupdf.csGRAY, clip=clip, alpha=False)
    return pix.tobytes("png")
```

---

## 4. Desain Stage-1 Triage (`services/ocr/triage.py`)

Urutan eksekusi per halaman di dalam `triage_page(page, page_index)`:
1. **Cek Digital**: `digital_text = page.get_text().strip()`. Jika `len(digital_text) >= 30`, kembalikan segera (`source_mode="digital"`, 0,001 detik).
2. **Content-BBox Smart Crop (`page.get_image_info()`)**:
   - Ambil daftar gambar tersemat lewat `imgs = page.get_image_info()` (PyMuPDF).
   - Cari gambar dokumen utama terbesar (`main_img = max(imgs, key=lambda im: im["width"] * im["height"])`) untuk mengabaikan banner kecil seperti `img0 (564x64)`.
   - Ambil `content_rect = pymupdf.Rect(main_img["bbox"])`, lalu potong `38%` bagian atas dari `content_rect` (bukan `page.rect` A4 yang bisa kosong pada slip/nota di tengah kertas seperti `P6` & `P9`). Jika `imgs` kosong, fallback ke `page.rect`.
   - Render pada `dpi=90` grayscale (`alpha=False`) lalu jalankan `engine(png_bytes, use_cls=False)` dengan batas 25 box teratas untuk halaman padat.
3. **Fallback Margin Kosong / Orientasi Miring**: jika `res.txts` kosong (`boxes == 0`) atau total karakter `< 20`, panggil alur adaptif di `preprocess.py` (full-page `dpi=80`, `use_cls=True`, dan uji rotasi 90/270 derajat).
4. **Konkurensi Aman Core 5 120U**:
   - Batasi proses paralel maksimal **`1-2` worker per PDF** (karena ONNX Runtime sendiri sudah memanfaatkan multi-thread CPU secara internal; membuka 8 thread paralel justru menyebabkan *CPU thrashing* dan lonjakan RAM).
   - Lepas referensi `pix` dan `png_bytes` di setiap iterasi halaman agar penggunaan RAM tetap datar (< 400 MB) meski memproses file 46 MB.

---

## 5. Adaptive Preprocessing (`services/ocr/preprocess.py`)

Modul ini **hanya dipicu saat halaman bermasalah** (`p10_conf < 0.85`, `avg_conf < 0.75`, atau `boxes == 0`), sehingga halaman bersih tidak terkena beban CPU tambahan:

1. **4-Way Orientation Recovery (`0 / 90 / 180 / 270` derajat)**:
   - `use_cls=True` pada RapidOCR otomatis menangani teks terbalik `180` derajat.
   - Jika terdeteksi teks vertikal/miring `90` derajat (median `box_height > 2.2 * box_width` atau `avg_conf < 0.75`), uji rotasi `90` dan `270` derajat memakai `cv2.rotate(...)` (atau `page.set_rotation()` di PyMuPDF) lalu pilih hasil dengan `avg_conf` tertinggi.
2. **CLAHE Contrast Enhancement (`OpenCV`)**:
   - Terapkan `cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)` untuk mengangkat kontras tinta pudar, kertas karbon/dot-matrix 3-ply, atau bayangan kamera HP tanpa merusak garis angka tipis.
3. **Denoising Ringan & Retry Pass Parameter RapidOCR**:
   - Jalankan `cv2.fastNlMeansDenoising(enhanced, None, 8, 7, 21)` bila noise bintik tinggi.
   - Panggil ulang RapidOCR dengan parameter longgar (Context7 `/rapidai/rapidocr`): `engine(enhanced_img, use_cls=True, box_thresh=0.5, unclip_ratio=2.2, text_score=0.4)` (dari default `box_thresh=0.7, unclip_ratio=2.0`) agar digit tipis atau yang tersentuh pinggiran stempel basah tidak terpotong.
