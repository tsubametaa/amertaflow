import duckdb
from fastapi import APIRouter, Depends

from ..dependencies import get_duckdb_cursor, verify_internal_token
from ..schemas.audit import ACCOUNT_DOCUMENT_PROFILES, SamplingRequest

router = APIRouter(dependencies=[Depends(verify_internal_token)])


@router.get("/account-profiles")
def list_account_document_profiles() -> dict:
    """
    Mengembalikan daftar referensi jenis dokumen per akun (Revenue, Inventory, COGS, Fixed Assets, dll.)
    agar auditor bisa mencentang dokumen mana saja yang ingin di-vouching di UI Next.js.
    """
    return {
        "status": "ok",
        "profiles": {
            account.value: [doc.value for doc in docs]
            for account, docs in ACCOUNT_DOCUMENT_PROFILES.items()
        },
    }


@router.post("/sample-gl")
def automate_audit_sampling(
    request: SamplingRequest,
    cur: duckdb.DuckDBPyConnection = Depends(get_duckdb_cursor),
) -> dict:
    """
    TODO: Otomasi Sampling (SA 315, SA 320, SA 530) menggunakan `cur` (MotherDuck cursor per request):
    1. Material Items (>= Performance Materiality pilihan auditor)
    2. Incomplete Document Items (dokumen pilihan auditor tidak lengkap)
    3. Anomaly / Red Flag Items (ala MindBridge)
    4. Sedikit Additional Random Sample pada populasi sisa di bawah PM
    """
    resolved = request.materiality.resolve_thresholds()
    # Smoke-check cursor aktif dari lifespan parent connection
    db_ping = cur.execute("SELECT 1").fetchone()
    return {
        "status": "not_implemented",
        "message": "TODO: Implementasikan services/duck_analytics.py untuk otomasi sampling berbasis materialitas, kelengkapan dokumen, anomali, dan porsi kecil sampel acak.",
        "db_cursor_ready": db_ping == (1,),
        "account_type": request.account_type.value,
        "resolved_materiality": resolved,
        "selected_doc_types": [doc.value for doc in request.selected_doc_types],
        "sampling_policy": {
            "prioritize_material_items": True,
            "prioritize_incomplete_docs": request.prioritize_incomplete_docs,
            "include_anomaly_flags": request.include_anomaly_flags,
            "additional_random_sample_size": request.additional_random_sample_size,
        },
    }
