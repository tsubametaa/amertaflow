import json

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app

AUTH_HEADERS = {"X-Internal-Token": settings.internal_api_token}


@pytest.fixture(autouse=True)
def use_local_duckdb_for_tests(monkeypatch: pytest.MonkeyPatch) -> None:
    """Pastikan unit test selalu pakai DuckDB in-memory lokal (tidak menyentuh MotherDuck cloud)."""
    monkeypatch.setattr(settings, "motherduck_token", "")
    monkeypatch.delenv("MOTHERDUCK_TOKEN", raising=False)


def test_health_check() -> None:
    with TestClient(app) as tc:
        response = tc.get("/health")
        assert response.status_code == 200
        assert response.json()["status"] == "ok"


def test_list_account_profiles() -> None:
    with TestClient(app) as tc:
        response = tc.get("/api/v1/analytics/account-profiles", headers=AUTH_HEADERS)
        assert response.status_code == 200
        profiles = response.json()["profiles"]
        assert "inventory" in profiles
        assert "faktur_pajak" in profiles["inventory"]
        assert "purchase_order" in profiles["inventory"]


def test_sample_gl_benchmark_calculator() -> None:
    payload = {
        "account_type": "inventory",
        "gl_file_path": "data/raw/gl_sample.parquet",
        "materiality": {
            "mode": "benchmark_calculator",
            "benchmark_type": "profit_before_tax",
            "benchmark_value": 2_000_000_000,
            "om_pct": 5.0,
            "pm_pct_of_om": 60.0,
            "trivial_pct_of_om": 4.0,
            "judgment_rationale": "Dipilih auditor sesuai profil risiko entitas manufaktur.",
        },
        "selected_doc_types": ["invoice", "faktur_pajak", "purchase_order"],
        "prioritize_incomplete_docs": True,
        "additional_random_sample_size": 5,
    }
    with TestClient(app) as tc:
        response = tc.post("/api/v1/analytics/sample-gl", json=payload, headers=AUTH_HEADERS)
        assert response.status_code == 200
        body = response.json()
        assert body["db_cursor_ready"] is True
        assert body["resolved_materiality"]["overall_materiality"] == 100_000_000.0
        assert body["resolved_materiality"]["performance_materiality"] == 60_000_000.0
        assert body["resolved_materiality"]["clearly_trivial"] == 4_000_000.0
        assert body["selected_doc_types"] == ["invoice", "faktur_pajak", "purchase_order"]


def test_vouch_bundle_selective_docs() -> None:
    files = {"file": ("bundle_inv_001.pdf", b"%PDF-1.4 dummy bundle bytes", "application/pdf")}
    data = {
        "account_type": "inventory",
        "selected_doc_types": json.dumps(["invoice", "faktur_pajak", "purchase_order"]),
        "sample_id": "SMP-2026-001",
    }
    with TestClient(app) as tc:
        response = tc.post(
            "/api/v1/ocr/vouch-bundle",
            files=files,
            data=data,
            headers=AUTH_HEADERS,
        )
        assert response.status_code == 200
        body = response.json()
        assert body["account_type"] == "inventory"
        assert body["requested_doc_types"] == ["invoice", "faktur_pajak", "purchase_order"]
        assert body["file_meta"]["processed_in_memory_only"] is True
        assert len(body["file_meta"]["sha256_hash"]) == 64
