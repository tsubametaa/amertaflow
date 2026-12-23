import duckdb
import numpy as np
import pytest

from app.schemas.sampling import MaterialityInput
from app.services.sampling import source
from app.services.sampling.anomaly_rules import run_benford_test
from app.services.sampling.ml_scorer import score_transactions_ml
from app.services.sampling.sampler import build_audit_sample
from app.sql import load_sql, validate_sql_identifier


def test_manual_materiality_rejects_pm_above_om() -> None:
    with pytest.raises(ValueError):
        MaterialityInput(
            mode="manual_amount",
            overall_materiality=100,
            performance_materiality=110,
            clearly_trivial=5,
        )


def test_sample_keeps_material_and_incomplete_items_ahead_of_residual() -> None:
    rows = [
        {"tx_ref_no": "M1", "amount": 60, "is_material": True, "missing_doc_types": ["invoice"], "missing_doc_count": 1,
         "is_weekend": False, "is_round_number": False, "is_duplicate": False, "is_split_suspect": False, "counterparty": "A"},
        {"tx_ref_no": "I1", "amount": 20, "is_material": False, "missing_doc_types": ["invoice"], "missing_doc_count": 1,
         "is_weekend": False, "is_round_number": False, "is_duplicate": False, "is_split_suspect": False, "counterparty": "B"},
    ]
    rows.extend(
        {"tx_ref_no": f"R{i}", "amount": 2 + i, "is_material": False, "missing_doc_types": [], "missing_doc_count": 0,
         "is_weekend": False, "is_round_number": False, "is_duplicate": False, "is_split_suspect": False, "counterparty": f"V{i}"}
        for i in range(8)
    )
    result = build_audit_sample(rows, "inventory", 50, additional_random_sample_size=2, include_anomaly_flags=False)
    by_ref = {sample["tx_ref_no"]: sample for sample in result["samples"]}
    assert by_ref["M1"]["priority_tier"] == "MATERIAL_HIGH"
    assert by_ref["I1"]["priority_tier"] == "INCOMPLETE_DOCUMENTS"
    assert sum(sample["priority_tier"] == "ADDITIONAL_RANDOM_RESIDUAL" for sample in result["samples"]) == 2


def test_ml_risk_scoring_is_reproducible() -> None:
    features = np.asarray([[float(index), index % 2] for index in range(40)])
    assert np.array_equal(score_transactions_ml(features), score_transactions_ml(features))


def test_benford_flags_uniform_leading_digits() -> None:
    result = run_benford_test(list(range(1001, 1101)))
    assert result["applicable"] is True
    assert result["p_value"] < 0.05


def test_duckdb_load_calculates_document_flags(tmp_path, monkeypatch) -> None:
    gl_file = tmp_path / "population.csv"
    gl_file.write_text(
        "tx_ref_no,amount,counterparty,posting_date,available_doc_types\n"
        "A1,60000000,Vendor A,2026-08-18,invoice\n"
        "A2,1000000,Vendor B,2026-08-19,invoice|purchase_order\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(source, "resolve_gl_path", lambda _path: gl_file)
    connection = duckdb.connect()
    try:
        rows = source.load_scored_population(connection, "data/raw/population.csv", ["invoice", "purchase_order"], 50_000_000)
    finally:
        connection.close()
    assert rows[0]["is_material"] is True
    assert rows[0]["missing_doc_types"] == ["purchase_order"]
    assert rows[1]["missing_doc_types"] == []


def test_sql_loader_rejects_traversal_and_invalid_identifier() -> None:
    assert "is_split_suspect" in load_sql("sampling/scoring/score_population.sql")
    with pytest.raises(ValueError):
        load_sql("../config.py")
    with pytest.raises(ValueError):
        validate_sql_identifier("gl_raw; DROP TABLE users")
