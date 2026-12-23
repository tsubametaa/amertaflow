from .base import field_value, find_value_near_anchor, parse_id_date, parse_idr_amount, spatial_rows


def parse_purchase_order(text: str, boxes: list | None = None, scores: list[float] | None = None) -> dict:
    rows = spatial_rows(text, boxes, scores)
    anchors = {
        "po_no": ([r"(?:PURCHASE\s*ORDER\s*(?:NO|NUMBER|#)|P\.?\s*O\.?\s*(?:NO|NUMBER|#)|NO\.?\s*PO)\s*[:#.-]?"], "ref"),
        "po_date": ([r"(?:PO\s*)?DATE\s*[:#-]?", r"(?:TANGGAL|TGL\.?)\s*[:#-]?"], "date"),
        "total_amount": (
            [r"(?:GRAND\s*TOTAL|TOTAL\s*(?:AMOUNT|NILAI|HARGA)|\bTOTAL\b(?!\s*(?:QTY|QUANTITY|KUANTITAS)))\s*[:#-]?"],
            "amount",
        ),
        "total_qty": ([r"(?:TOTAL\s*)?(?:QTY|QUANTITY|KUANTITAS)\s*[:#-]?"], "amount"),
    }
    values = {
        name: find_value_near_anchor(rows, patterns, expect=expect)
        for name, (patterns, expect) in anchors.items()
    }
    fields, confidence, bboxes = {}, {}, {}
    for name, value in values.items():
        raw, confidence[name], bboxes[name] = field_value(value)
        if name == "po_date":
            fields[name] = parse_id_date(raw)
        elif name in {"total_amount", "total_qty"}:
            fields[name] = parse_idr_amount(raw)
        else:
            fields[name] = raw.strip(" :#-")[:100] if raw else None
    fields["currency"] = "IDR" if "RP" in text.upper() or "IDR" in text.upper() else None
    fields["field_confidence"] = confidence
    fields["field_bbox"] = bboxes
    return fields
