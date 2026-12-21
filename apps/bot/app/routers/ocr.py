import hashlib
import json
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from ..dependencies import verify_internal_token
from ..schemas.audit import AuditAccountType, DocumentType

router = APIRouter(dependencies=[Depends(verify_internal_token)])


@router.post("/vouch-bundle")
async def vouch_document_bundle(
    file: Annotated[UploadFile, File(description="File PDF multi-halaman atau gambar bundle dokumen dari klien")],
    account_type: Annotated[AuditAccountType, Form(description="Akun yang diaudit (mis. inventory, revenue, fixed_assets)")],
    selected_doc_types: Annotated[
        str,
        Form(description='JSON array jenis dokumen yang dipilih auditor, mis. ["invoice","faktur_pajak","purchase_order"]'),
    ],
    sample_id: Annotated[str | None, Form(description="ID sampel dari Google Sheets / PBC List")] = None,
) -> dict:
    """
    Selective Multi-Document Vouching (100% Offline & In-Memory untuk mencegah kebocoran data klien ke publik):
    - Terima 1 bundle PDF/gambar dari n8n atau Next.js (multipart/form-data: Form + UploadFile, sesuai docs FastAPI).
    - Proses hanya di RAM (jangan simpan file mentah ke disk & jangan log teks sensitif klien!).
    - Klasifikasikan halaman bundle lalu HANYA ekstrak & vouching dokumen yang dipilih auditor di `selected_doc_types`.
    """
    try:
        raw_list = json.loads(selected_doc_types)
        if not isinstance(raw_list, list) or len(raw_list) == 0:
            raise ValueError("selected_doc_types harus berupa JSON array tidak kosong.")
        parsed_doc_types = [DocumentType(item) for item in raw_list]
    except (json.JSONDecodeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Format selected_doc_types tidak valid: {exc}",
        ) from exc

    # Baca file sepenuhnya di memori (RAM) — hindari penulisan file mentah klien ke disk (Privasi Data!)
    raw_bytes = await file.read()
    sha256_hash = hashlib.sha256(raw_bytes).hexdigest()

    return {
        "status": "not_implemented",
        "message": "TODO: Implementasikan services/doc_classifier.py + services/local_ocr.py untuk memecah halaman PDF in-memory (PyMuPDF), memfilter dokumen pilihan auditor, dan menjalankan RapidOCR lokal.",
        "sample_id": sample_id,
        "account_type": account_type.value,
        "requested_doc_types": [doc.value for doc in parsed_doc_types],
        "file_meta": {
            "filename": file.filename,
            "content_type": file.content_type,
            "size_bytes": len(raw_bytes),
            "sha256_hash": sha256_hash,
            "processed_in_memory_only": True,
        },
        "vouching_preview": {
            "found_doc_types": [],
            "skipped_doc_types": [],
            "missing_requested_doc_types": [doc.value for doc in parsed_doc_types],
        },
    }
