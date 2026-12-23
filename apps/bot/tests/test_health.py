import json

import pymupdf
import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.services.sampling import source

AUTH_HEADERS = {"X-Internal-Token": settings.internal_api_token}


@pytest.fixture(autouse=True)
def use_local_duckdb_for_tests(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "motherduck_token", "")
    monkeypatch.delenv("MOTHERDUCK_TOKEN", raising=False)


def _invoice_pdf() -> bytes:
    document = pymupdf.open()
    page = document.new_page()
    page.insert_textbox(
        pymupdf.Rect(50, 50, 500, 320),
        "INVOICE\nINVOICE NO: INV-001\nDATE: 18/08/2026\nDPP: Rp 100.000\n"
        "PPN: Rp 11.000\nGRAND TOTAL: Rp 111.000",
    )
    content = document.tobytes()
    document.close()
    return content


def test_health_check() -> None:
    with TestClient(app) as client:
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json()["status"] == "ok"


def test_internal_token_is_required() -> None:
    with TestClient(app) as client:
        response = client.get("/api/v1/analytics/account-profiles")
        assert response.status_code == 401


def test_list_account_profiles() -> None:
    with TestClient(app) as client:
        response = client.get("/api/v1/analytics/account-profiles", headers=AUTH_HEADERS)
        assert response.status_code == 200
        profiles = response.json()["profiles"]
        assert "inventory" in profiles
        assert "faktur_pajak" in profiles["inventory"]
        assert "purchase_order" in profiles["inventory"]


def test_sample_gl_returns_prioritized_samples(tmp_path, monkeypatch) -> None:
    gl_file = tmp_path / "gl.csv"
    gl_file.write_text(
        "tx_ref_no,amount,counterparty,posting_date,available_doc_types\n"
        "A1,60000000,Vendor A,2026-08-18,invoice\n"
        "A2,1000000,Vendor B,2026-08-19,invoice|faktur_pajak|purchase_order\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(source, "resolve_gl_path", lambda _path: gl_file)
    payload = {
        "account_type": "inventory",
        "gl_file_path": "data/raw/gl_sample.csv",
        "materiality": {
            "mode": "benchmark_calculator",
            "benchmark_type": "profit_before_tax",
            "benchmark_value": 2_000_000_000,
            "om_pct": 5.0,
            "pm_pct_of_om": 60.0,
            "trivial_pct_of_om": 4.0,
        },
        "selected_doc_types": ["invoice", "faktur_pajak", "purchase_order"],
        "additional_random_sample_size": 1,
    }
    with TestClient(app) as client:
        response = client.post("/api/v1/analytics/sample-gl", json=payload, headers=AUTH_HEADERS)
    assert response.status_code == 200
    body = response.json()
    assert body["resolved_materiality"]["overall_materiality"] == 100_000_000.0
    assert body["resolved_materiality"]["performance_materiality"] == 60_000_000.0
    assert body["total_population"] == 2
    assert body["samples"][0]["priority_tier"] == "MATERIAL_HIGH"


def test_async_vouch_bundle_returns_job_and_progress() -> None:
    files = {"file": ("bundle.pdf", _invoice_pdf(), "application/pdf")}
    data = {"account_type": "inventory", "selected_doc_types": json.dumps(["invoice"])}
    with TestClient(app) as client:
        accepted = client.post(
            "/api/v1/ocr/vouch-bundle?async_mode=true",
            files=files,
            data=data,
            headers=AUTH_HEADERS,
        )
        assert accepted.status_code == 202
        job = client.get(f"/api/v1/ocr/jobs/{accepted.json()['job_id']}", headers=AUTH_HEADERS)
    assert job.status_code == 200
    assert job.json()["status"] == "completed"
    assert job.json()["processed_pages"] == job.json()["total_pages"] == 1


def test_vouch_bundle_rejects_upload_over_configured_limit(monkeypatch) -> None:
    monkeypatch.setattr(settings, "max_pdf_upload_mb", 1)
    files = {"file": ("large.pdf", b"x" * (1024 * 1024 + 1), "application/pdf")}
    data = {"account_type": "inventory", "selected_doc_types": json.dumps(["invoice"])}
    with TestClient(app) as client:
        response = client.post("/api/v1/ocr/vouch-bundle", files=files, data=data, headers=AUTH_HEADERS)
    assert response.status_code == 413


def test_vouch_bundle_runs_local_pipeline_and_returns_mini_pdf() -> None:
    files = {"file": ("bundle.pdf", _invoice_pdf(), "application/pdf")}
    data = {
        "account_type": "inventory",
        "selected_doc_types": json.dumps(["invoice", "faktur_pajak", "purchase_order"]),
        "sample_id": "SMP-2026-001",
    }
    with TestClient(app) as client:
        response = client.post("/api/v1/ocr/vouch-bundle", files=files, data=data, headers=AUTH_HEADERS)
        assert response.status_code == 200
        body = response.json()
        assert body["account_type"] == "inventory"
        assert body["requested_doc_types"] == ["invoice", "faktur_pajak", "purchase_order"]
        assert body["file_meta"]["processed_in_memory_only"] is True
        assert body["triage_summary"]["found_doc_types"] == ["invoice"]
        assert body["validation"]["vouching_status"] == "INCOMPLETE_REQUIRED_DOC"
        download = client.get(body["mini_pdf"]["download_path"], headers=AUTH_HEADERS)
        assert download.status_code == 200
        assert download.headers["content-type"] == "application/pdf"
        assert client.get(body["mini_pdf"]["download_path"], headers=AUTH_HEADERS).status_code == 404
        job_id = body["mini_pdf"]["download_path"].split("/")[-2]
        job = client.get(f"/api/v1/ocr/jobs/{job_id}", headers=AUTH_HEADERS).json()
        assert job["result"]["mini_pdf"]["available"] is False
