# [AI 01] Materialitas Auditor, MotherDuck & Otomasi Sampling

> **Target Kode:** `apps/bot/app/services/sampling/`, `apps/bot/app/sql/sampling/` & `apps/bot/app/routers/analytics.py`
> **Menutup Celah:** #1 (prioritas sampel material, bukan dominan acak), #2 (otomasi sampling + vouching), #3 (prioritas dokumen tidak lengkap), #8 (materialitas ditentukan sendiri oleh auditor).
> **Referensi Terverifikasi Context7:** `MotherDuck` (`/websites/motherduck`), `DuckDB` (`/duckdb/duckdb-python`), `SciPy` (`/scipy/scipy`), `scikit-learn` (`/websites/scikit-learn_stable`).

---

## 1. Koneksi MotherDuck (`services/sampling/connection.py`)

Pola produksi sudah terpasang di `app/main.py` (`lifespan`) dan `app/dependencies.py` (`get_duckdb_cursor`):
- **1 Parent Connection per Proses** di `lifespan`: `duckdb.connect(f"md:{db}", config={"motherduck_token": token})` (fallback ke `duckdb.connect()` in-memory jika `MOTHERDUCK_TOKEN` kosong).
- **1 Cursor per Request** lewat `cur = Depends(get_duckdb_cursor)` (`request.app.state.db.cursor()` + `finally: cur.close()`).
- Route `POST /api/v1/analytics/sample-gl` wajib `def` (sync) agar DuckDB berjalan di threadpool FastAPI tanpa memblokir event loop.

---

## 2. Penetapan Materialitas oleh Auditor (`services/sampling/materiality.py`)

Menutup **Celah #8**: persentase dan nilai OM, PM, dan Clearly Trivial **tidak di-hardcode**; auditor menentukannya sendiri sesuai perhitungan KAP (SA 320):
- **`mode="manual_amount"`**: auditor input langsung angka hasil hitungannya bersama senior/partner (`overall_materiality`, `performance_materiality`, `clearly_trivial`).
- **`mode="benchmark_calculator"`**: auditor memilih `benchmark_type` (`profit_before_tax`, `total_revenue`, `total_assets`, `total_equity`, `total_expenses`), memasukkan `benchmark_value`, dan menentukan sendiri persentasenya (`om_pct`, `pm_pct_of_om` lazim 50-75%, `trivial_pct_of_om` lazim 3-5%) + `judgment_rationale` untuk dokumentasi SA 230.
- Validasi guardrail bisnis: `0 <= clearly_trivial < performance_materiality <= overall_materiality`.

---

## 3. Aturan Anomali SQL & Benford's Law (`services/sampling/anomaly_rules.py`)

### A. Query DuckDB pada 100% Populasi GL
Ingest file CSV/Parquet klien ke tabel MotherDuck (`CREATE OR REPLACE TABLE ... AS SELECT * FROM read_parquet(?)`), lalu jalankan 1 query analitik berbasis window function untuk menandai seluruh populasi:
- **`is_material`**: `ABS(amount) >= performance_materiality`
- **`missing_doc_count`**: jumlah dokumen di `selected_doc_types` pilihan auditor yang tidak ada pada kolom `available_doc_types` transaksi tersebut (**Menutup Celah #3**).
- **`is_duplicate`**: `COUNT(*) OVER (PARTITION BY tx_ref_no) > 1` atau kombinasi `(counterparty, amount, posting_date)`.
- **`is_weekend`**: `DAYOFWEEK(posting_date) IN (0, 6)`.
- **`is_round_number`**: `ABS(amount) >= 10000000 AND MOD(CAST(ABS(amount) AS BIGINT), 1000000) = 0`.
- **`is_split_suspect`**: `SUM(ABS(amount)) OVER (PARTITION BY counterparty ORDER BY posting_date RANGE BETWEEN INTERVAL 2 DAY PRECEDING AND CURRENT ROW) >= performance_materiality AND ABS(amount) < performance_materiality`.

### B. Uji Benford's Law (`scipy.stats.chisquare`, Context7 `/scipy/scipy`)
```python
import numpy as np
from scipy.stats import chisquare

BENFORD_PROBS = np.array([np.log10(1 + 1 / d) for d in range(1, 10)])

def run_benford_test(amounts: np.ndarray) -> dict:
    positive = np.abs(amounts[amounts != 0])
    if len(positive) < 50:
        return {"applicable": False, "reason": "Populasi terlalu kecil (< 50 baris)"}
    first_digits = np.array([int(str(float(x)).lstrip("0.")[0]) for x in positive])
    f_obs = np.array([(first_digits == d).sum() for d in range(1, 10)], dtype=float)
    f_exp = BENFORD_PROBS * len(first_digits)
    stat, p_value = chisquare(f_obs=f_obs, f_exp=f_exp)
    return {
        "applicable": True,
        "chi2_stat": round(float(stat), 4),
        "p_value": round(float(p_value), 6),
        "deviation_detected": bool(p_value < 0.05),
        "observed_pct": [round(float(x / len(first_digits) * 100), 2) for x in f_obs],
        "expected_pct": [round(float(x * 100), 2) for x in BENFORD_PROBS],
    }
```

---

## 4. Machine Learning Risk Scorer (`services/sampling/ml_scorer.py`)

Terverifikasi Context7 (`/websites/scikit-learn_stable`):
```python
import numpy as np
from sklearn.ensemble import IsolationForest

def score_transactions_ml(feature_matrix: np.ndarray, contamination: float = 0.02) -> np.ndarray:
    if len(feature_matrix) < 30:
        return np.zeros(len(feature_matrix), dtype=float)
    model = IsolationForest(
        n_estimators=100,
        contamination=contamination,
        random_state=42,  # hasil 100% reproducible untuk pengujian Skripsi
        n_jobs=-1,
    )
    model.fit(feature_matrix)
    # decision_function: negatif = outlier, positif = normal -> petakan ke 0..100
    raw = model.decision_function(feature_matrix)
    return np.round(np.clip((0.5 - raw) * 100.0, 0.0, 100.0), 2)
```
Fitur numerik per baris: `[log1p(abs(amount)), is_weekend, is_round_number, missing_doc_count, vendor_tx_count, is_split_suspect]`.

---

## 5. Orkestrator 4 Prioritas Sampling (`services/sampling/sampler.py`)

Menutup **Celah #1, #2, #3** secara tegas (sampel material dan dokumen tidak lengkap selalu jadi mayoritas, sampel acak hanya pelengkap porsi kecil):

1. **Tier 1 (`MATERIAL_HIGH`)**: 100% transaksi dengan `ABS(amount) >= performance_materiality`.
2. **Tier 2 (`INCOMPLETE_DOCUMENTS`)**: transaksi dengan `missing_doc_count > 0` (diurutkan dari nominal terbesar terlebih dahulu).
3. **Tier 3 (`ANOMALY_RISK`)**: transaksi yang belum masuk Tier 1-2 tetapi kena flag `is_duplicate`, `is_split_suspect`, atau `ml_risk_score >= 70`.
4. **Tier 4 (`ADDITIONAL_RANDOM_RESIDUAL`)**: dari populasi sisa di bawah PM yang belum terpilih di Tier 1-3, ambil **sejumlah kecil** sampel (`additional_random_sample_size`, default `5`) memakai seeded random / *Monetary Unit Sampling* (MUS) berbobot nominal agar tetap *reproducible*.

Setiap baris terpilih wajib membawa: `sample_no`, `tx_ref_no`, `account_type`, `gl_amount`, `priority_tier`, `sample_reasons: list[str]`, `missing_doc_types: list[str]`, `risk_score`, dan ringkasan `coverage_pct` (persentase nilai rupiah yang teruji terhadap total saldo akun).
