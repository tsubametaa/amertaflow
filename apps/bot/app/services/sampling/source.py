import json
from pathlib import Path
from uuid import uuid4

import duckdb

from ...config import REPO_ROOT
from ...sql import render_sql, validate_sql_identifier


SQL_CREATE_RAW = "sampling/ingest/create_raw_table.sql"
SQL_INSPECT_RAW = "sampling/ingest/inspect_raw_columns.sql"
SQL_CREATE_NORM = "sampling/ingest/create_norm_table.sql"
SQL_DROP_TEMP = "sampling/ingest/drop_temp_table.sql"
SQL_SCORE_POPULATION = "sampling/scoring/score_population.sql"


ALIASES = {
    "tx_ref_no": ("tx_ref_no", "transaction_id", "reference", "ref_no", "document_number"),
    "amount": ("amount", "gl_amount", "debit_credit", "nominal", "value"),
    "counterparty": ("counterparty", "vendor", "vendor_name", "customer", "customer_name"),
    "posting_date": ("posting_date", "transaction_date", "date", "doc_date"),
    "available_doc_types": ("available_doc_types", "document_types", "documents"),
}


def resolve_gl_path(path: str) -> Path:
    candidate = Path(path)
    data_root = (REPO_ROOT / "data").resolve()
    if not candidate.is_absolute():
        candidate = (REPO_ROOT / candidate if candidate.parts[:1] == ("data",) else data_root / candidate)
    resolved = candidate.resolve()
    if data_root not in resolved.parents:
        raise ValueError("gl_file_path harus berada di dalam folder data/.")
    if resolved.suffix.lower() not in {".csv", ".parquet", ".pq"}:
        raise ValueError("Format GL harus CSV atau Parquet.")
    if not resolved.is_file():
        raise FileNotFoundError("File GL tidak ditemukan di folder data/.")
    return resolved


def _quoted(identifier: str) -> str:
    return '"' + identifier.replace('"', '""') + '"'


def _column_expression(columns: dict[str, str], canonical: str) -> str:
    source = next((columns[name] for name in ALIASES[canonical] if name in columns), None)
    if source is None:
        return "NULL"
    quoted = _quoted(source)
    if canonical == "amount":
        return f"TRY_CAST({quoted} AS DOUBLE)"
    if canonical == "posting_date":
        return f"TRY_CAST({quoted} AS DATE)"
    if canonical == "available_doc_types":
        return quoted
    return f"CAST({quoted} AS VARCHAR)"


def load_scored_population(
    cursor: duckdb.DuckDBPyConnection,
    path: str,
    selected_doc_types: list[str],
    performance_materiality: float,
) -> list[dict]:
    """Load an allow-listed file and calculate population flags inside DuckDB."""
    source_path = resolve_gl_path(path)
    loader = validate_sql_identifier(
        "read_parquet" if source_path.suffix.lower() in {".parquet", ".pq"} else "read_csv_auto"
    )
    raw_table = validate_sql_identifier(f"gl_raw_{uuid4().hex}")
    norm_table = validate_sql_identifier(f"gl_norm_{uuid4().hex}")
    try:
        cursor.execute(
            render_sql(SQL_CREATE_RAW, raw_table=raw_table, loader=loader),
            [str(source_path)],
        )
        cursor.execute(render_sql(SQL_INSPECT_RAW, raw_table=raw_table))
        columns = {str(row[0]).casefold(): str(row[0]) for row in cursor.description}
        if not any(name in columns for name in ALIASES["amount"]):
            raise ValueError("GL wajib memiliki kolom amount, gl_amount, nominal, atau value.")
        projections = "ROW_NUMBER() OVER () AS source_row, " + ", ".join(
            f"{_column_expression(columns, field)} AS {field}"
            for field in ALIASES
        )
        cursor.execute(
            render_sql(
                SQL_CREATE_NORM,
                norm_table=norm_table,
                projections=projections,
                raw_table=raw_table,
            )
        )
        cursor.execute(
            render_sql(SQL_SCORE_POPULATION, norm_table=norm_table),
            [performance_materiality, performance_materiality, performance_materiality],
        )
        description = [str(item[0]) for item in cursor.description]
        records = [dict(zip(description, row, strict=True)) for row in cursor.fetchall()]
        for row in records:
            row["amount"] = float(row["amount"] or 0)
            row["available_doc_types"] = _parse_doc_types(row["available_doc_types"])
            missing = set(selected_doc_types) - set(row["available_doc_types"])
            row["missing_doc_types"] = sorted(missing)
            row["missing_doc_count"] = len(missing)
        return records
    finally:
        cursor.execute(render_sql(SQL_DROP_TEMP, table_name=norm_table))
        cursor.execute(render_sql(SQL_DROP_TEMP, table_name=raw_table))


def _parse_doc_types(value: object) -> list[str]:
    if value is None:
        return []
    if isinstance(value, (list, tuple, set)):
        return [str(item).strip().lower() for item in value if str(item).strip()]
    text = str(value).strip()
    if text.startswith("["):
        try:
            parsed = json.loads(text)
            return [str(item).strip().lower() for item in parsed]
        except json.JSONDecodeError:
            pass
    return [part.strip().lower() for part in text.replace(";", ",").replace("|", ",").split(",") if part.strip()]
