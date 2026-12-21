"""
Otomasi Sampling & Big Data Audit Analytics menggunakan DuckDB + MotherDuck Cloud.

Pola Koneksi Produksi (Lifespan Parent Connection + Cursor per Request):
- `create_parent_duckdb_connection()` dipanggil SEKALI saat startup FastAPI di `app/main.py` (`lifespan`),
  disimpan di `app.state.db`, dan ditutup bersih saat shutdown.
- Tiap request memakai dependency `cur = Depends(get_duckdb_cursor)` dari `app/dependencies.py`
  (`request.app.state.db.cursor()`) agar thread-safe & bebas overhead handshake MotherDuck per request.
- Jika `MOTHERDUCK_TOKEN` terisi, menggunakan:
  `duckdb.connect(f"md:{db}", config={"motherduck_token": token})`
- Jika `MOTHERDUCK_TOKEN` kosong (dev/test offline), otomatis fallback ke DuckDB in-memory lokal.

Urutan prioritas sampling sesuai praktik KAP (SA 315, SA 320, SA 530):
1. Material Items: semua transaksi signifikan >= Performance Materiality (PM) yang ditentukan auditor sendiri.
2. Incomplete Documents: transaksi material/signifikan yang dokumen pendukung pilihan auditor tidak lengkap.
3. Anomaly / Red Flags (ala MindBridge): duplikat, split transaction, angka bulat, weekend posting, Benford's Law.
4. Additional Random Sample (porsi kecil): beberapa sampel tambahan secara acak untuk populasi sisa di bawah PM.
"""

import os

import duckdb

from ..config import settings


def create_parent_duckdb_connection() -> duckdb.DuckDBPyConnection:
    """Buka satu parent connection per proses FastAPI (MotherDuck Cloud atau fallback DuckDB lokal)."""
    token = settings.motherduck_token or os.environ.get("MOTHERDUCK_TOKEN", "")
    if token:
        return duckdb.connect(
            f"md:{settings.motherduck_database}",
            config={"motherduck_token": token},
        )
    return duckdb.connect()


# TODO: Implementasikan fungsi-fungsi analitik berikut menerima `cur` (cursor per request):
# - ingest_gl_to_motherduck(cur, local_path: str, table_name: str) -> int
# - flag_incomplete_documents(cur, table_name: str, selected_doc_types: list[str]) -> list[dict]
# - score_anomalies_mindbridge(cur, table_name: str, performance_materiality: float) -> list[dict]
# - build_audit_sample(scored_rows, pm: float, additional_random_sample_size: int) -> list[dict]
