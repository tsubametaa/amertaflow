import duckdb
from fastapi import APIRouter, Depends, HTTPException, status

from ..dependencies import get_duckdb_cursor, verify_internal_token
from ..schemas.common import ACCOUNT_DOCUMENT_PROFILES
from ..schemas.sampling import SamplingRequest, SamplingResponse
from ..services.sampling.materiality import resolve_materiality
from ..services.sampling.sampler import build_audit_sample
from ..services.sampling.source import load_scored_population

router = APIRouter(dependencies=[Depends(verify_internal_token)])

@router.get("/account-profiles")
def list_account_document_profiles() -> dict:
    return {
        "status": "ok",
        "profiles": {
            account.value: [doc.value for doc in docs]
            for account, docs in ACCOUNT_DOCUMENT_PROFILES.items()
        },
    }

@router.post("/sample-gl", response_model=SamplingResponse)
def automate_audit_sampling(
    request: SamplingRequest,
    cur: duckdb.DuckDBPyConnection = Depends(get_duckdb_cursor),
) -> dict:
    resolved = resolve_materiality(request.materiality)
    selected_doc_types = [doc.value for doc in request.selected_doc_types]
    try:
        rows = load_scored_population(
            cur,
            request.gl_file_path,
            selected_doc_types if request.prioritize_incomplete_docs else [],
            resolved["performance_materiality"],
        )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)) from exc
    except duckdb.Error as exc:
        raise HTTPException(status_code=400, detail="GL tidak dapat dibaca atau kolomnya tidak valid.") from exc
    sample = build_audit_sample(
        rows,
        request.account_type.value,
        resolved["performance_materiality"],
        request.additional_random_sample_size,
        request.include_anomaly_flags,
    )
    return {
        "status": "completed",
        "account_type": request.account_type,
        "resolved_materiality": resolved,
        "total_population": sample["total_population"],
        "selected_count": len(sample["samples"]),
        "coverage_pct": sample["coverage_pct"],
        "samples": sample["samples"],
        "benford_test": sample["benford_test"],
    }
