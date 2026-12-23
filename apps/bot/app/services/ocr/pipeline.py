from collections.abc import Callable
from hashlib import sha256
from time import perf_counter
from typing import Any

import pymupdf

from .classifier import apply_continuations, classify_page
from .engine import get_ocr_engine, output_parts, render_page_png, run_ocr
from .mini_pdf import build_mini_pdf_bytes
from .parsers.faktur_pajak import parse_faktur_pajak
from .parsers.generic import parse_generic
from .parsers.invoice import parse_invoice
from .parsers.purchase_order import parse_purchase_order
from .preprocess import adaptive_ocr_with_image, is_vertical_layout
from .triage import triage_page
from .validator import validate_documents

PARSERS = {
    "invoice": parse_invoice,
    "faktur_pajak": parse_faktur_pajak,
    "purchase_order": parse_purchase_order,
}

DOC_ID_KEYS = {
    "invoice": "invoice_no",
    "faktur_pajak": "nsfp",
    "purchase_order": "po_no",
}

# Header/identity fields belong to page 1; totals/summary amounts come from the last page.
FIRST_PAGE_FIELDS = {
    "invoice_no",
    "invoice_date",
    "due_date",
    "po_ref_no",
    "nsfp",
    "faktur_date",
    "invoice_ref_no",
    "qr_payload",
    "po_no",
    "po_date",
    "doc_ref_no",
    "doc_date",
    "currency",
}


def _deep_region(page: Any, region: dict, source_mode: str) -> dict:
    if source_mode == "digital":
        return region
    x0, y0, x1, y1 = region.get("deep_bbox", region["bbox"])
    clip = pymupdf.Rect(x0, y0, x1, y1)
    image = render_page_png(page, dpi=200, clip=clip)
    engine = get_ocr_engine()
    output = run_ocr(engine, image, use_det=True, use_cls=True, use_rec=True)
    boxes, texts, scores = output_parts(output)
    avg_conf = sum(scores) / len(scores) if scores else 0.0
    p10_conf = sorted(scores)[max(0, int((len(scores) - 1) * 0.1))] if scores else 0.0
    vertical = is_vertical_layout(boxes)
    if not boxes or avg_conf < 0.75 or p10_conf < 0.85 or vertical:
        output, image, _ = adaptive_ocr_with_image(engine, image, force_orientation=vertical)
        boxes, texts, scores = output_parts(output)
        avg_conf = sum(scores) / len(scores) if scores else 0.0
    return {
        **region,
        "text": "\n".join(texts),
        "boxes": boxes,
        "scores": scores,
        "confidence": avg_conf,
        "image_bytes": image,
    }


def _parse_region(label: str, region: dict) -> dict:
    parser = PARSERS.get(label, parse_generic)
    extra = {"image_bytes": region.get("image_bytes")} if label == "faktur_pajak" else {}
    return parser(region["text"], region.get("boxes"), region.get("scores"), **extra)


def _merge_document_fields(target: dict[str, Any], incoming: dict[str, Any]) -> None:
    target_conf = target.setdefault("field_confidence", {})
    target_bbox = target.setdefault("field_bbox", {})
    incoming_conf = incoming.get("field_confidence") or {}
    incoming_bbox = incoming.get("field_bbox") or {}
    for name, value in incoming.items():
        if name in {"field_confidence", "field_bbox"}:
            continue
        if value is None:
            continue
        if name in FIRST_PAGE_FIELDS and target.get(name) is not None:
            continue
        target[name] = value
        if name in incoming_conf:
            target_conf[name] = incoming_conf[name]
        if name in incoming_bbox:
            target_bbox[name] = incoming_bbox[name]


def _should_merge_into_last(
    docs: list[dict],
    label: str,
    page_number: int,
    region: dict,
    incoming_fields: dict[str, Any],
) -> bool:
    if not docs:
        return False
    last_doc = docs[-1]
    if region.get("inherited") and last_doc["pages"][-1] == page_number - 1:
        return True
    id_key = DOC_ID_KEYS.get(label, "doc_ref_no")
    last_id = last_doc["fields"].get(id_key)
    incoming_id = incoming_fields.get(id_key)
    return bool(
        last_id
        and incoming_id
        and last_doc["pages"][-1] == page_number - 1
        and str(last_id).casefold() == str(incoming_id).casefold()
    )


def _compute_document_totals(extracted_public: dict[str, list[dict]]) -> dict[str, float]:
    totals: dict[str, float] = {}
    for doc_type, docs in extracted_public.items():
        amounts = [
            float(doc["fields"]["total_amount"])
            for doc in docs
            if isinstance(doc["fields"].get("total_amount"), (int, float))
        ]
        if amounts:
            totals[doc_type] = round(sum(amounts), 2)
    return totals


def process_vouch_bundle(
    raw_bytes: bytes,
    filename: str,
    sample_id: str | None,
    account_type: str,
    selected_doc_types: list[str],
    job_id: str,
    on_progress: Callable[[int, int], None] | None = None,
) -> tuple[dict, bytes]:
    started = perf_counter()
    try:
        source = pymupdf.open(stream=raw_bytes, filetype="pdf")
    except Exception as exc:
        raise ValueError("File tidak dapat dibuka sebagai PDF.") from exc
    try:
        total_pages = len(source)
        if total_pages == 0:
            raise ValueError("PDF tidak berisi halaman.")
        triage_weight = total_pages // 2
        deep_weight = total_pages - triage_weight
        triaged, page_classes, orientations = [], [], []
        for index, page in enumerate(source):
            result = triage_page(page, index)
            regions = []
            for region in result["regions"]:
                classified = classify_page(region["text"], region["boxes"], region["height"])
                regions.append({
                    **region,
                    "label": classified["label"],
                    "classification_score": classified["score"],
                    "classification_confidence": classified["confidence"],
                    "inherited": False,
                })
            labels = [region["label"] for region in regions]
            primary = next((label for label in labels if label != "unclassified_check"), "unclassified_check")
            if len(labels) == 1 and labels[0] == "no_new_header":
                primary = "no_new_header"
            result["regions"] = regions
            result["labels"] = labels
            triaged.append(result)
            page_classes.append({"label": primary, "confidence": result["confidence"], "inherited": False})
            orientations.append(result["orientation"])
            if on_progress:
                on_progress((index + 1) * triage_weight // total_pages, total_pages)
        apply_continuations(page_classes, selected_doc_types, orientations)
        for index, page_result in enumerate(triaged):
            if page_classes[index].get("inherited"):
                for region in page_result["regions"]:
                    if region["label"] == "no_new_header":
                        region["label"] = page_classes[index]["label"]
                        region["inherited"] = True
                page_result["labels"] = [region["label"] for region in page_result["regions"]]

        extracted: dict[str, list[dict]] = {}
        matched_pages, review_pages, skipped_types = set(), set(), set()
        for index, (page, result) in enumerate(zip(source, triaged, strict=True)):
            page_number = index + 1
            eligible = [region for region in result["regions"] if region["label"] in selected_doc_types]
            for region in eligible:
                label = region["label"]
                deep = _deep_region(page, region, result["source_mode"])
                fields = _parse_region(label, deep)
                docs = extracted.setdefault(label, [])
                if _should_merge_into_last(docs, label, page_number, region, fields):
                    document = docs[-1]
                else:
                    document = {"pages": [], "fields": {}, "confidence_values": []}
                    docs.append(document)
                if page_number not in document["pages"]:
                    document["pages"].append(page_number)
                document["confidence_values"].append(deep["confidence"])
                _merge_document_fields(document["fields"], fields)
                matched_pages.add(index)
            if "unclassified_check" in result["labels"]:
                review_pages.add(index)
            skipped_types.update(
                label
                for label in result["labels"]
                if label not in selected_doc_types and label not in {"no_new_header", "unclassified_check"}
            )
            if on_progress:
                deep_progress = ((index + 1) * deep_weight + total_pages - 1) // total_pages
                on_progress(triage_weight + deep_progress, total_pages)
        extracted_public = {
            doc_type: [
                {
                    "doc_index": doc_idx,
                    "pages": document["pages"],
                    "fields": document["fields"],
                    "avg_confidence": sum(document["confidence_values"]) / len(document["confidence_values"]),
                    "math_valid": None,
                }
                for doc_idx, document in enumerate(docs, 1)
            ]
            for doc_type, docs in extracted.items()
        }
        all_docs = [doc for docs in extracted_public.values() for doc in docs]
        avg_confidence = (
            sum(doc["avg_confidence"] for doc in all_docs) / len(all_docs)
            if all_docs
            else 0.0
        )
        validation = validate_documents(
            extracted_public,
            selected_doc_types,
            sorted(i + 1 for i in review_pages),
            avg_confidence,
        )
        mini_pages = sorted(matched_pages | review_pages)
        mini_pdf = build_mini_pdf_bytes(source, mini_pages)
        payload = {
            "status": "completed",
            "sample_id": sample_id,
            "account_type": account_type,
            "requested_doc_types": selected_doc_types,
            "file_meta": {
                "filename": filename,
                "total_pages": total_pages,
                "digital_pages": sum(page["source_mode"] == "digital" for page in triaged),
                "scanned_pages": sum(page["source_mode"] == "scanned" for page in triaged),
                "size_bytes": len(raw_bytes),
                "sha256_hash": sha256(raw_bytes).hexdigest(),
                "processed_in_memory_only": True,
                "elapsed_seconds": round(perf_counter() - started, 4),
            },
            "triage_summary": {
                "matched_pages": sorted(index + 1 for index in matched_pages),
                "review_pages": sorted(index + 1 for index in review_pages),
                "skipped_page_count": total_pages - len(matched_pages | review_pages),
                "found_doc_types": sorted(extracted),
                "skipped_doc_types": sorted(skipped_types),
                "missing_requested_doc_types": validation["missing_requested_doc_types"],
            },
            "extracted_documents": extracted_public,
            "document_totals": _compute_document_totals(extracted_public),
            "validation": validation,
            "mini_pdf": {
                "available": bool(mini_pdf),
                "page_count": len(mini_pages),
                "size_bytes": len(mini_pdf),
                "download_path": f"/api/v1/ocr/jobs/{job_id}/mini-pdf" if mini_pdf else None,
            },
        }
        return payload, mini_pdf
    finally:
        source.close()
