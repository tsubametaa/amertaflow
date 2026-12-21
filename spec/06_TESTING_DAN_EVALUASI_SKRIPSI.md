# Fitur 6 — Dataset Simulasi, Testing & Evaluasi Bab 4 Skripsi

## Tujuan Fitur
Menyiapkan **dataset simulasi yang realistis** (multi-akun + skenario salah saji dan ketidaklengkapan dokumen), automated testing (`pytest`), serta metrik pengukuran kuantitatif untuk **Bab 4 Skripsi S1 Akuntansi**.

---

## 1. Generator Dataset Simulasi (`data/`)

Buat script generator (mis. `apps/bot/scripts/generate_dummy_audit_data.py`) yang menghasilkan 3 jenis data simulasi:

1. **Populasi GL (`data/raw/gl_pembelian_50k.parquet`)** — 50.000 baris transaksi pembelian akun *Inventory* (1 tahun buku) yang sengaja disisipi skenario nyata KAP:
   - **~25 transaksi material (`>= PM`)** (mis. PM = Rp 50.000.000).
   - **15 transaksi dengan dokumen pendukung tidak lengkap** (mis. *Faktur Pajak* atau *PO* tidak ada).
   - **5 transaksi *double booking*** (nomor invoice sama tercatat 2 kali).
   - **5 transaksi *split invoice*** (dipecah di bawah batas otorisasi ke vendor sama dalam 2 hari).
   - **5 transaksi *cut-off error*** (barang diterima Januari tahun berikutnya, tapi dicatat Desember).
   - **5 transaksi *fictitious*** (ada di GL, tidak ada bukti fisik IoT & tidak ada dokumen di Drive).
2. **Bundle PDF Multi-Dokumen Campuran (`data/invoices/01_SIJA_PEMBELIAN.pdf` s.d. `10_SIJA_PEMBELIAN.pdf`)**:
   - Tiap file PDF menggabungkan halaman **PDF digital asli** dan **halaman scan gambar** (Invoice, Faktur Pajak, PO, Surat Jalan, BAST, Agreement), termasuk 1–2 halaman yang sengaja dibuat miring/buram untuk menguji *fail-safe* `UNCLASSIFIED_CHECK` dan *guardrail* `DPP + PPN != Total`.
3. **Log Sensor IoT (`data/iot_logs/receiving_2026.json`)**:
   - Catatan kedatangan fisik gudang untuk transaksi valid, dan sengaja dikosongkan untuk transaksi *fictitious*!

---

## 2. Pengujian Teknis Otomatis (`apps/bot/tests/`)

Perluas test di `apps/bot/tests/` dan jalankan selalu dengan:
```powershell
cd apps\bot
.\.venv\Scripts\python.exe -m pytest -v
```

Daftar test yang perlu ditambahkan per modul:
- `tests/test_sampling.py`: pastikan transaksi `>= PM` & `INCOMPLETE_DOCUMENTS` 100% masuk sampel, dan `additional_random_sample_size` sesuai angka yang diminta auditor.
- `tests/test_classifier.py`: pastikan `Invoice`, `Faktur Pajak`, dan `PO` lolos seleksi; `BAST`, `Agreement`, `Delivery Order`, dan `Request Order` di-skip; halaman lanjutan terbawa; dan halaman buram masuk `unclassified_check`.
- `tests/test_ocr_guardrail.py`: pastikan `DPP + PPN != Total` memicu `needs_auditor_review = True`.
- `tests/test_integrity.py`: pastikan dokumen asli → `hash_verified = True`, dan file yang diubah 1 byte → `hash_verified = False`.

---

## 3. Desain Eksperimen Evaluasi untuk Bab 4 Skripsi S1 Akuntansi

Gunakan **skenario uji komparasi** pada sampel yang sama (mis. 30 sampel transaksi akun *Inventory* & *Revenue*) antara **Metode Manual (Excel + Buka PDF satu-satu)** vs **Sistem Otomasi Sampling & Selective Vouching Ini**:

| Metrik Evaluasi | Cara Pengukuran | Target Pembuktian Skripsi |
| :--- | :--- | :--- |
| **Efisiensi Waktu (Menit/Sampel)** | Catat waktu mulai dari terima GL 50.000 baris + 30 bundle PDF hingga KKA terisi lengkap | Penurunan waktu kerja signifikan (terutama karena skip halaman non-terpilih + Mini-PDF review). |
| **Akurasi Deteksi Salah Saji (*Recall/Precision*)** | Berapa banyak salah saji sisipan (*double booking*, *variance*, *cut-off*, *incomplete doc*, *fictitious*) yang berhasil tertangkap | Deteksi lebih konsisten dan mengurangi *human error* akibat kelelahan membaca puluhan halaman. |
| **Kepatuhan Privasi & Standar Audit** | Checklist kepatuhan SA 230, SA 315, SA 320, SA 500, SA 530, Kode Etik IAPI (0 request ke AI publik) | Memastikan 0% kebocoran data klien ke internet dan tetap mempertahankan *Human-in-the-Loop sign-off*. |
| **Kelayakan Perangkat Kerja** | Ukur penggunaan RAM & waktu per PDF pada laptop standar **Intel Core 5 120U (tanpa GPU)** | Membuktikan sistem layak dipakai KAP kecil-menengah tanpa investasi server GPU mahal. |
