"""Backward-compatible imports for the original audit schema module."""

from .common import ACCOUNT_DOCUMENT_PROFILES, AuditAccountType, DocumentType
from .integrity import IntegrityVerifyRequest
from .sampling import BenchmarkType, MaterialityInput, SamplingRequest, SamplingResponse
from .vouching import ExtractedDocResult, PageTriageItem, VouchBundleResponse

__all__ = [
    "ACCOUNT_DOCUMENT_PROFILES",
    "AuditAccountType",
    "BenchmarkType",
    "DocumentType",
    "ExtractedDocResult",
    "IntegrityVerifyRequest",
    "MaterialityInput",
    "PageTriageItem",
    "SamplingRequest",
    "SamplingResponse",
    "VouchBundleResponse",
]
