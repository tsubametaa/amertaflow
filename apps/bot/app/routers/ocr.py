import json
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from ..config import settings
from ..dependencies import verify_internal_token
from ..schemas.common import AuditAccountType, DocumentType
from ..schemas.vouching import JobAcceptedResponse, JobStatusResponse, VouchBundleResponse
from ..services.ocr.job_store import JobStore, job_store
from ..services.ocr.pipeline import process_vouch_bundle

router = APIRouter(dependencies=[Depends(verify_internal_token)])

def _parse_selected_types(value: str) -> list[str]:
    try:
        raw_list = json.loads(value)
        if not isinstance(raw_list, list) or not raw_list:
            raise ValueError
        return list(dict.fromkeys(DocumentType(item).value for item in raw_list))
    except (json.JSONDecodeError, TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="selected_doc_types harus berupa JSON array jenis dokumen yang valid.",
        ) from exc


def _run_background_job(
    store: JobStore,
    job_id: str,
    raw_bytes: bytes,
    filename: str,
    sample_id: str | None,
    account_type: str,
    selected_doc_types: list[str],
) -> None:
    try:
        result, mini_pdf = process_vouch_bundle(
            raw_bytes,
            filename,
            sample_id,
            account_type,
            selected_doc_types,
            job_id,
            on_progress=lambda processed, total: store.set_progress(job_id, processed, total),
        )
        store.complete(job_id, result, mini_pdf)
    except ValueError:
        store.fail(job_id, "File tidak dapat diproses sebagai PDF.")
    except Exception:
        store.fail(job_id, "Terjadi kesalahan saat memproses dokumen secara lokal.")


@router.post(
    "/vouch-bundle",
    response_model=None,
    responses={200: {"model": VouchBundleResponse}, 202: {"model": JobAcceptedResponse}},
)
async def vouch_document_bundle(
    background_tasks: BackgroundTasks,
    file: Annotated[UploadFile, File(description="Bundle PDF multi-halaman milik klien")],
    account_type: Annotated[AuditAccountType, Form()],
    selected_doc_types: Annotated[str, Form()],
    sample_id: Annotated[str | None, Form()] = None,
    async_mode: Annotated[bool, Query()] = False,
) -> Response | VouchBundleResponse:
    selected = _parse_selected_types(selected_doc_types)
    limit_bytes = settings.max_pdf_upload_mb * 1024 * 1024
    raw_bytes = await file.read(limit_bytes + 1)
    await file.close()
    if len(raw_bytes) > limit_bytes:
        raise HTTPException(status_code=413, detail="Ukuran PDF melebihi MAX_PDF_UPLOAD_MB.")
    if not raw_bytes:
        raise HTTPException(status_code=422, detail="File PDF kosong.")
    job_id = job_store.create()
    filename = file.filename or "upload.pdf"
    if async_mode:
        background_tasks.add_task(
            _run_background_job,
            job_store,
            job_id,
            raw_bytes,
            filename,
            sample_id,
            account_type.value,
            selected,
        )
        accepted = JobAcceptedResponse(job_id=job_id)
        return JSONResponse(status_code=202, content=accepted.model_dump())
    try:
        result, mini_pdf = await run_in_threadpool(
            process_vouch_bundle,
            raw_bytes,
            filename,
            sample_id,
            account_type.value,
            selected,
            job_id,
            on_progress=lambda processed, total: job_store.set_progress(job_id, processed, total),
        )
    except ValueError as exc:
        job_store.fail(job_id, "File tidak dapat diproses sebagai PDF.")
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        job_store.fail(job_id, "Terjadi kesalahan saat memproses dokumen secara lokal.")
        raise HTTPException(status_code=500, detail="Terjadi kesalahan saat memproses dokumen secara lokal.") from exc
    job_store.complete(job_id, result, mini_pdf)
    return VouchBundleResponse.model_validate(result)


@router.get("/jobs/{job_id}", response_model=JobStatusResponse)
def get_ocr_job(job_id: str) -> dict:
    job = job_store.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job tidak ditemukan atau sudah kedaluwarsa.")
    return job


@router.get("/jobs/{job_id}/mini-pdf")
def download_mini_pdf(job_id: str) -> Response:
    content = job_store.take_mini_pdf(job_id)
    if content is None:
        raise HTTPException(status_code=404, detail="Mini-PDF tidak tersedia, sudah diunduh, atau job kedaluwarsa.")
    return Response(content=content, media_type="application/pdf")
