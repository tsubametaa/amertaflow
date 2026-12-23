from .base import field_value, find_value_near_anchor, parse_id_date, parse_idr_amount, spatial_rows


def parse_generic(text: str, boxes: list | None = None, scores: list[float] | None = None) -> dict:
    rows = spatial_rows(text, boxes, scores)
    values = {
        "doc_ref_no": find_value_near_anchor(rows, [r"(?:NO\.?\s*(?:DOKUMEN|BUKTI|REFERENSI)|REFERENCE\s*NO)\s*[:#-]?"]),
        "doc_date": find_value_near_anchor(rows, [r"(?:TANGGAL|DATE)\s*[:#-]?"]),
        "total_amount": find_value_near_anchor(rows, [r"(?:GRAND\s*TOTAL|TOTAL\s*(?:TAGIHAN|AMOUNT|NILAI))\s*[:#-]?"]),
    }
    fields, confidence, bboxes = {}, {}, {}
    for name, value in values.items():
        raw, confidence[name], bboxes[name] = field_value(value)
        fields[name] = parse_id_date(raw) if name == "doc_date" else parse_idr_amount(raw) if name == "total_amount" else raw
    fields["notes"] = None
    fields["field_confidence"] = confidence
    fields["field_bbox"] = bboxes
    return fields
