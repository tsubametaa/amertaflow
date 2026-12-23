from fastapi import APIRouter, Depends

from ..dependencies import verify_internal_token
from ..schemas.audit import IntegrityVerifyRequest

router = APIRouter(dependencies=[Depends(verify_internal_token)])

@router.post("/verify")
async def verify_document_integrity(payload: IntegrityVerifyRequest) -> dict:
    """TODO: Verifikasi hash SHA-256 ke Smart Contract lokal + cocokkan log penerimaan IoT gudang."""
    return {
        "status": "not_implemented",
        "message": "TODO: Implementasikan services/integrity/iot_verifier.py dan services/integrity/chain_client.py.",
        "received_payload": payload.model_dump(),
    }
