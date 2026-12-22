# [AI - Bagian 1] Materialitas Auditor, MotherDuck & Otomasi Sampling (Ala MindBridge)

> **Target Folder Kode:** `apps/bot` (`app/services/duck_analytics.py`, `app/routers/analytics.py`, `app/schemas/audit.py`)  
> **Referensi Terverifikasi Context7:**
> - **MotherDuck Cloud DuckDB** (`/websites/motherduck`)
> - **DuckDB Python** (`/duckdb/duckdb-python`)
> - **scikit-learn `IsolationForest`** (`/websites/scikit-learn_stable`)
> - **FastAPI Lifespan & Dependencies** (`/websites/fastapi_tiangolo`)

## Tujuan Modul AI Sampling
Mengotomatisasi **penetapan materialitas oleh auditor (SA 320)** dan **penarikan sampel berbasis risiko (SA 315 & SA 530)** pada **100% populasi GL** di **MotherDuck Cloud (10 GB Free Tier)** dengan menggabungkan aturan materialitas, kelengkapan dokumen, *Benford's Law*, dan **Machine Learning (`IsolationForest`)** ala MindBridge.

---

## 1. Koneksi Produksi MotherDuck (`lifespan` + Cursor per Request)

Sudah terpasang di `apps/bot`:
- **[`apps/bot/app/main.py`](../../apps/bot/app/main.py)**: 1 parent connection per proses di `lifespan` (`app.state.db = create_parent_duckdb_connection()`).
- **[`apps/bot/app/services/duck_analytics.py`](../../apps/bot/app/services/duck_analytics.py)**: `duckdb.connect(f"md:{db}", config={"motherduck_token": token})` + fallback lokal bila token kosong.
- **[`apps/bot/app/dependencies.py`](../../apps/bot/app/dependencies.py)**: `get_duckdb_cursor` membuat 1 cursor per request (`request.app.state.db.cursor()` + `finally: cur.close()`).
- Gunakan route sync (`def`) di `analytics.py` agar DuckDB berjalan di *threadpool* FastAPI tanpa memblokir event loop.

---

## 2. Penetapan Materialitas Bebas oleh Auditor (SA 320)

Skema `MaterialityInput` di [`apps/bot/app/schemas/audit.py`](../../apps/bot/app/schemas/audit.py) mendukung **2 mode**:
1. **`mode="manual_amount"`**: auditor input langsung angka OM, PM, dan *Clearly Trivial* hasil hitungannya sendiri bersama senior/partner.
2. **`mode="benchmark_calculator"`**: auditor pilih benchmark (`profit_before_tax`, `total_revenue`, `total_assets`, `total_equity`, `total_expenses`), nilai benchmark, dan persentase sendiri (`om_pct`, `pm_pct_of_om` 50–75%, `trivial_pct_of_om` 3–5%) + `judgment_rationale`.

---

## 3. Prioritas Otomasi Sampling + ML Anomaly Scoring (`IsolationForest`)

### A. Ingest 100% Populasi GL ke MotherDuck
```python
def ingest_gl_to_motherduck(cur, local_file_path: str, table_name: str) -> int:
    reader = "read_parquet" if local_file_path.endswith(".parquet") else "read_csv_auto"
    cur.execute(f"CREATE OR REPLACE TABLE {table_name} AS SELECT * FROM {reader}(?)", [local_file_path])
    return cur.execute(f"SELECT COUNT(*) FROM {table_name}").fetchone()[0]
```

### B. 4 Lapisan Prioritas Sampling (Sesuai Praktik KAP)
1. **Prioritas 1 — Sampel Material (`amount >= PM`)**: semua transaksi bernilai signifikan (risiko besar) wajib masuk.
2. **Prioritas 2 — Dokumen Pendukung Tidak Lengkap (`INCOMPLETE_DOCUMENTS`)**: transaksi yang kekurangan minimal 1 dokumen dari `selected_doc_types` pilihan auditor.
3. **Prioritas 3 — Anomali Risiko Ala MindBridge**:
   - **Rule-based SQL (DuckDB)**: *duplicate booking* (`COUNT(*) OVER (PARTITION BY tx_ref_no) > 1`), *weekend posting* (`DAYOFWEEK(posting_date) IN (0, 6)`), *round number* (`MOD(CAST(amount AS BIGINT), 1000000) = 0`), *split transaction*, dan uji *Benford's Law* (`scipy.stats.chisquare`).
   - **Machine Learning (`IsolationForest` — Terverifikasi Context7 `/websites/scikit-learn_stable`)**:
     ```python
     import numpy as np
     from sklearn.ensemble import IsolationForest

     # Fitur numerik: [log_amount, is_weekend, is_round_number, missing_doc_count, vendor_tx_freq]
     model = IsolationForest(
         n_estimators=100,
         contamination=0.02,  # estimasi ~2% transaksi outlier (range (0, 0.5] atau 'auto')
         random_state=42,     # WAJIB diisi agar hasil 100% reproducible untuk Skripsi!
         n_jobs=-1,           # paralelisasi fit di semua core CPU Core 5 120U
     )
     model.fit(X)
     # decision_function: makin RENDAH (negatif) = makin ANOMALI; positif = normal
     raw_scores = model.decision_function(X)
     # Normalisasi ke MindBridge-like Risk Score (0 = normal, 100 = sangat mencurigakan)
     ml_risk_score = np.clip((0.5 - raw_scores) * 100, 0, 100)
     ```
4. **Prioritas 4 — Porsi Kecil Sampel Acak Tambahan (`additional_random_sample_size`, default 5)**: hanya untuk populasi sisa non-material (`amount < PM`) yang belum masuk Prioritas 1–3.

## Checklist Selesai Modul AI Sampling
- [ ] `MOTHERDUCK_TOKEN` terisi di root `.env` dan `GET /health` menampilkan `"analytics_db": "motherduck"`.
- [ ] `POST /api/v1/analytics/sample-gl` mengembalikan daftar sampel terurut 4 prioritas + skor `IsolationForest` + uji Benford.
- [ ] Hasil sampling bisa dilihat di dashboard `apps/web` dan dikirim ke Google Sheets (PBC).
