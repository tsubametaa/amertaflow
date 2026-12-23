import re
from typing import Any

from .base import field_value, find_value_near_anchor, parse_id_date, parse_idr_amount, spatial_rows

NSFP_PATTERN = re.compile(r"\b(?:\d{3}\.\d{3}-\d{2}\.\d{8}|\d{16,17})\b")


def decode_qr_payload(image_bytes: bytes | None) -> str | None:
    if not image_bytes:
        return None
    import cv2
    import numpy as np

    image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        return None
    payload, _, _ = cv2.QRCodeDetector().detectAndDecode(image)
    return payload or None


def _extract_nsfp(rows: list[list[dict]], full_text: str, qr_payload: str | None) -> tuple[str | None, float, list | None]:
    if qr_payload:
        qr_match = NSFP_PATTERN.search(qr_payload)
        if qr_match:
            return qr_match.group(0), 1.0, None
    for row in rows:
        for token in row:
            token_match = NSFP_PATTERN.search(token["text"])
            if token_match:
                return token_match.group(0), float(token["confidence"]), token["bbox"]
    fallback_match = NSFP_PATTERN.search(full_text)
    if fallback_match:
        return fallback_match.group(0), 0.0, None
    return None, 0.0, None


def parse_faktur_pajak(
    text: str,
    boxes: list | None = None,
    scores: list[float] | None = None,
    image_bytes: bytes | None = None,
) -> dict:
    rows = spatial_rows(text, boxes, scores)
    full_text = "\n".join(token["text"] for row in rows for token in row)
    qr_payload = decode_qr_payload(image_bytes)
    nsfp, nsfp_conf, nsfp_bbox = _extract_nsfp(rows, full_text, qr_payload)
    anchors = {
        "faktur_date": ([r"(?:TANGGAL\s*)?(?:FAKTUR|INVOICE)?\s*(?:TANGGAL|TGL\.?)\s*[:#-]?", r"DATE\s*[:#-]?"], "date"),
        "dpp": ([r"(?:DPP|DASAR\s*PENGENAAN\s*PAJAK)\s*[:#-]?"], "amount"),
        "ppn": ([r"(?:PPN|PAJAK\s*PERTAMBAHAN\s*NILAI)\s*[:#-]?"], "amount"),
        "total_amount": ([r"(?:TOTAL\s*TAGIHAN|TOTAL\s*FAKTUR|JUMLAH\s*PPN\s*DAN\s*DPP|\bTOTAL\b)\s*[:#-]?"], "amount"),
        "invoice_ref_no": ([r"(?:REFERENSI|NO\.?\s*INVOICE|INVOICE\s*NO)\s*[:#.-]?"], "ref"),
    }
    values = {
        name: find_value_near_anchor(rows, patterns, expect=expect)
        for name, (patterns, expect) in anchors.items()
    }
    fields: dict[str, Any] = {
        "nsfp": nsfp,
        "qr_payload": qr_payload,
    }
    confidence: dict[str, float] = {"nsfp": nsfp_conf}
    bboxes: dict[str, list | None] = {"nsfp": nsfp_bbox}
    for name, value in values.items():
        raw, confidence[name], bboxes[name] = field_value(value)
        if name == "faktur_date":
            fields[name] = parse_id_date(raw)
        elif name in {"dpp", "ppn", "total_amount"}:
            fields[name] = parse_idr_amount(raw)
        else:
            fields[name] = raw
    fields["field_confidence"] = confidence
    fields["field_bbox"] = bboxes
    return fields
