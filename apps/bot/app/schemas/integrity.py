from pydantic import BaseModel, Field


class IntegrityVerifyRequest(BaseModel):
    document_id: str = Field(..., description="ID dokumen atau nomor transaksi")
    sha256_hash: str = Field(..., pattern=r"^[a-fA-F0-9]{64}$")
    po_number: str | None = None
    transaction_date: str | None = None


class IntegrityVerifyResponse(BaseModel):
    status: str
    verified: bool
    document_id: str
