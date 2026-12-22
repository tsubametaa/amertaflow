# [TESTING & SKRIPSI] Dataset Simulasi Multi-Akun, Pytest & Evaluasi Bab 4

> **Target Folder Kode:** `data/` & `apps/bot/tests/`

## Tujuan Modul Testing & Skripsi
Menyiapkan dataset simulasi yang realistis, pengujian otomatis (`pytest`), dan metrik pengukuran eksperimental untuk **Bab 4 Skripsi S1 Akuntansi**.

---

## 1. Generator Dataset Simulasi (`data/`)

Buat script generator (mis. `apps/bot/scripts/generate_dummy_audit_data.py`) yang menghasilkan:
1. **Populasi GL (`data/raw/gl_pembelian_50k.parquet`)** — 50.000 baris transaksi pembelian akun *Inventory* yang disisipi kasus nyata KAP:
   - **~25 transaksi material (`>= PM`)** (mis. PM = Rp 50.000.000).
   - **15 transaksi dokumen pendukung tidak lengkap** (mis. *Faktur Pajak* atau *PO* tidak ada).
   - **5 transaksi *double booking*** (nomor invoice sama tercatat 2 kali).
   - **5 transaksi *split invoice*** (dipecah di bawah batas otorisasi ke vendor sama dalam 2 hari).
   - **5 transaksi *cut-off error*** (barang diterima Januari tahun berikutnya, dicatat Desember).
   - **5 transaksi *fictitious*** (ada di GL, tidak ada log IoT & tidak ada dokumen di Drive).
2. **Bundle PDF Multi-Dokumen Campuran (`data/invoices/01_SIJA_PEMBELIAN.pdf` s.d. `10_SIJA_PEMBELIAN.pdf`)**:
   - Campuran halaman **PDF digital asli** dan **halaman scan gambar** (Invoice, Faktur Pajak, PO, Surat Jalan, BAST, Agreement), termasuk 1–2 halaman miring/buram untuk menguji *fail-safe* `unclassified_check` dan guardrail `DPP + PPN != Total`.
3. **Log Sensor IoT (`data/iot_logs/receiving_2026.json`)**:
   - Catatan kedatangan fisik untuk transaksi valid, dan dikosongkan untuk transaksi *fictitious*.

---

## 2. Pengujian Teknis Otomatis (`apps/bot/tests/`)

```powershell
cd apps\bot
.\.venv\Scripts\python.exe -m pytest -v
```

Test yang perlu ditambahkan:
- `tests/test_sampling.py`: transaksi `>= PM` & `INCOMPLETE_DOCUMENTS` 100% masuk sampel; `IsolationForest` reproducible (`random_state=42`); `additional_random_sample_size` sesuai input.
- `tests/test_classifier.py`: `Invoice`, `Faktur Pajak`, `PO` lolos seleksi; `BAST`, `Agreement`, `Delivery Order`, `Request Order` di-skip; halaman lanjutan terbawa; halaman buram masuk `unclassified_check`.
- `tests/test_ocr_guardrail.py`: `DPP + PPN != Total` memicu `needs_auditor_review = True`.
- `tests/test_integrity.py`: dokumen asli → `hash_verified = True`; diubah 1 byte → `hash_verified = False`.

---

## 3. Desain Eksperimen Evaluasi untuk Bab 4 Skripsi S1 Akuntansi

Bandingkan pada 30 sampel transaksi akun *Inventory* & *Revenue* antara **Metode Manual** vs **Sistem Otomasi Sampling & Selective Vouching Ini**:

| Metrik Evaluasi | Cara Pengukuran | Target Pembuktian Skripsi |
| :--- | :--- | :--- |
| **Efisiensi Waktu (Menit/Sampel)** | Catat waktu mulai terima GL 50.000 baris + 30 bundle PDF hingga KKA terisi lengkap | Penurunan waktu kerja signifikan berkat skip halaman non-terpilih + Mini-PDF review. |
| **Akurasi Deteksi Salah Saji (*Recall/Precision*)** | Persentase salah saji sisipan (*double booking*, *variance*, *cut-off*, *incomplete doc*, *fictitious*) yang tertangkap | Deteksi lebih konsisten dan mengurangi *human error* akibat kelelahan. |
| **Kepatuhan Privasi & Standar Audit** | Checklist SA 230, 315, 320, 500, 530 & Kode Etik IAPI (0 request ke AI publik) | 0% kebocoran data klien ke internet & tetap mempertahankan *Human-in-the-Loop sign-off*. |
| **Kelayakan Perangkat Kerja** | Ukur RAM & waktu per PDF di laptop standar **Intel Core 5 120U (tanpa GPU)** | Layak dipakai KAP kecil-menengah tanpa investasi server GPU mahal. |
