# Fitur 2 — Materialitas Auditor & Otomasi Sampling di MotherDuck (`apps/bot`)

> **Referensi Terverifikasi Context7:**
> - **MotherDuck Cloud DuckDB** (`/websites/motherduck`)
> - **DuckDB Python** (`/duckdb/duckdb-python`)
> - **FastAPI Lifespan & Dependencies** (`/websites/fastapi_tiangolo`)

## Tujuan Fitur
Mengotomatisasi tahap **penetapan materialitas oleh auditor (SA 320)** dan **penarikan sampel berbasis risiko (SA 315 & SA 530)** terhadap **100% populasi Buku Besar (GL)** di **MotherDuck Cloud (10 GB Free Tier)** — bukan sekadar sampel acak, melainkan memprioritaskan **sampel yang material** dan **dokumen pendukung tidak lengkap**.

---

## 1. Koneksi Produksi MotherDuck (`lifespan` + Cursor per Request)

Struktur dasar sudah terpasang di `apps/bot`:
- **[`apps/bot/app/main.py`](../apps/bot/app/main.py)**: membuka **1 parent connection per proses** di `lifespan` (`app.state.db = create_parent_duckdb_connection()`) dan menutup otomatis saat shutdown.
- **[`apps/bot/app/services/duck_analytics.py`](../apps/bot/app/services/duck_analytics.py)**: menggunakan `duckdb.connect(f"md:{settings.motherduck_database}", config={"motherduck_token": token})` (otomatis fallback ke DuckDB lokal saat offline/testing).
- **[`apps/bot/app/dependencies.py`](../apps/bot/app/dependencies.py)**: `get_duckdb_cursor` membuat **1 cursor per request** (`request.app.state.db.cursor()` + `finally: cur.close()`) agar *thread-safe*.
- **Penting**: Endpoint query DuckDB di [`apps/bot/app/routers/analytics.py`](../apps/bot/app/routers/analytics.py) menggunakan `def` (sync) agar FastAPI menjalankannya di *threadpool* tanpa memblokir event loop.

---

## 2. Penetapan Materialitas oleh Auditor (SA 320)

Skema `MaterialityInput` sudah tersedia di [`apps/bot/app/schemas/audit.py`](../apps/bot/app/schemas/audit.py) dengan **2 mode bebas pilihan auditor**:
1. **`mode="manual_amount"`**: Auditor mengetik langsung angka `overall_materiality`, `performance_materiality`, dan `clearly_trivial` hasil perhitungan bersama senior/partner.
2. **`mode="benchmark_calculator"`**: Auditor memilih `benchmark_type` (`profit_before_tax`, `total_revenue`, `total_assets`, `total_equity`, `total_expenses`), mengisi `benchmark_value`, lalu menentukan sendiri `om_pct`, `pm_pct_of_om` *(rentang lazim 50%–75%)*, dan `trivial_pct_of_om` *(rentang lazim 3%–5%)* beserta `judgment_rationale`.

---

## 3. Logika Otomasi Sampling yang Harus Diimplementasikan di `duck_analytics.py`

### Langkah A — Ingest 100% Populasi GL ke MotherDuck
```python
def ingest_gl_to_motherduck(cur, local_file_path: str, table_name: str) -> int:
    # Baca CSV atau Parquet lokal lalu materialisasikan ke tabel MotherDuck
    reader = "read_parquet" if local_file_path.endswith(".parquet") else "read_csv_auto"
    cur.execute(f"CREATE OR REPLACE TABLE {table_name} AS SELECT * FROM {reader}(?)", [local_file_path])
    return cur.execute(f"SELECT COUNT(*) FROM {table_name}").fetchone()[0]
```

### Langkah B — Urutan Prioritas Sampling (Sesuai Praktik KAP)
Buat query SQL di `score_and_sample_gl(cur, request: SamplingRequest)` dengan **4 lapisan prioritas**:

1. **Prioritas 1 — Sampel Material (`amount >= PM`)**:
   - Semua transaksi bernilai signifikan (risiko besar) wajib masuk (`priority_tier = '1_MATERIAL'`).
2. **Prioritas 2 — Dokumen Pendukung Tidak Lengkap (`INCOMPLETE_DOCUMENTS`)**:
   - Bandingkan kolom `available_doc_types` pada GL/register klien terhadap `request.selected_doc_types` pilihan auditor. Transaksi yang kekurangan minimal 1 dokumen wajib langsung masuk (`priority_tier = '2_INCOMPLETE_DOC'`).
3. **Prioritas 3 — Anomali Risiko Ala MindBridge (`ANOMALY_FLAG`)**:
   - **Duplicate Suspect**: `COUNT(*) OVER (PARTITION BY tx_ref_no) > 1` atau kombinasi `(counterparty, amount, posting_date)`.
   - **Weekend / Holiday Posting**: `DAYOFWEEK(posting_date) IN (0, 6)`.
   - **Round Number Suspicious**: `amount >= 10000000 AND MOD(CAST(amount AS BIGINT), 1000000) = 0`.
   - **Split Transaction**: total beberapa transaksi ke vendor sama dalam rentang 3 hari melampaui batas otorisasi/PM.
   - **Benford's Law** (di Python dengan `scipy.stats.chisquare` pada digit awal `CAST(LEFT(CAST(ABS(amount) AS VARCHAR), 1) AS INT)`).
4. **Prioritas 4 — Porsi Kecil Sampel Acak Tambahan (`additional_random_sample_size`, default 5)**:
   - Hanya diambil dari sisa populasi non-material (`amount < PM` dan belum terpilih di Prioritas 1–3) menggunakan `ORDER BY RANDOM() LIMIT ?` (atau *Monetary Unit Sampling* berbobot nominal).

### Langkah C — Format Output JSON ke TanStack Start (`apps/web`) & Google Sheets (PBC)
Kembalikan daftar sampel beserta alasan terpilihnya (`sample_priority_reason`), ringkasan distribusi Benford, dan persentase cakupan nilai rupiah (*coverage %* dari total saldo akun).

## Checklist Selesai Fitur 2
- [ ] `MOTHERDUCK_TOKEN` terisi di root `.env` dan `GET /health` menampilkan `"analytics_db": "motherduck"`.
- [ ] `POST /api/v1/analytics/sample-gl` menghasilkan daftar sampel terurut berdasarkan 4 prioritas di atas.
- [ ] Hasil uji Benford & nilai *coverage %* bisa ditampilkan di dashboard TanStack Start (`apps/web`).
