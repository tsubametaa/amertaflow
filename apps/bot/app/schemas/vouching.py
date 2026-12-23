from typing import Any

from pydantic import BaseModel, Field

from .common import AuditAccountType, DocumentType


class PageTriageItem(BaseModel):
    page_index: int
    label: str
    source_mode: str
    confidence: float = 0.0
    text: str = ""
    review_required: bool = False


class ExtractedDocResult(BaseModel):
    doc_index: int = 1
    pages: list[int]
    fields: dict[str, Any]
    avg_confidence: float
    math_valid: bool | None = None


class VouchBundleResponse(BaseModel):
    status: str = "completed"
    sample_id: str | None = None
    account_type: AuditAccountType
    requested_doc_types: list[DocumentType]
    file_meta: dict[str, Any]
    triage_summary: dict[str, Any]
    extracted_documents: dict[str, list[ExtractedDocResult]]
    document_totals: dict[str, float] = Field(default_factory=dict)
    validation: dict[str, Any]
    mini_pdf: dict[str, Any]


class JobAcceptedResponse(BaseModel):
    job_id: str
    status: str = "processing"


class JobStatusResponse(BaseModel):
    job_id: str
    status: str
    processed_pages: int
    total_pages: int
    result: VouchBundleResponse | None = None
    error: str | None = None
