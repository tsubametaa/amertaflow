import re

from .base import field_value, find_value_near_anchor, parse_id_date, parse_idr_amount, spatial_rows


def parse_invoice(text: str, boxes: list | None = None, scores: list[float] | None = None) -> dict:
    rows = spatial_rows(text, boxes, scores)
    full_text = "\n".join(token["text"] for row in rows for token in row)
    anchors = {
        "invoice_no": (
            [
                r"(?:INVOICE\s*(?:NO|NUMBER|#)|NO\.?\s*(?:INVOICE|INV|FAKTUR|TAGIHAN|NOTA))\s*[:#.-]?",
                r"(?:VOUCHER|DOC(?:UMENT)?|REF(?:ERENCE)?)\s*(?:NO|NUMBER|#)\s*[:#.-]?",
            ],
            "ref",
        ),
        "invoice_date": ([r"(?:INVOICE\s*)?DATE\s*[:#-]?", r"(?:TANGGAL|TGL\.?)\s*[:#-]?"], "date"),
        "due_date": ([r"DUE\s*DATE\s*[:#-]?", r"JATUH\s*TEMPO\s*[:#-]?"], "date"),
        "po_ref_no": ([r"(?:P\.?\s*O\.?|PURCHASE\s*ORDER)\s*(?:NO|NUMBER|#)\s*[:#.-]?"], "ref"),
        "subtotal_dpp": ([r"(?:SUB\s*TOTAL|SUBTOTAL|DPP|DASAR\s*PENGENAAN\s*PAJAK)\s*[:#-]?"], "amount"),
        "tax_ppn": ([r"(?:PPN|VAT)\s*[:#-]?"], "amount"),
        "total_amount": (
            [r"(?:GRAND\s*TOTAL|TOTAL\s*(?:TAGIHAN|AMOUNT|BAYAR|HARGA|NETTO)|\bTOTAL\b|JUMLAH\s*(?:TAGIHAN|BAYAR))\s*[:#-]?"],
            "amount",
        ),
    }
    values = {
        name: find_value_near_anchor(rows, patterns, expect=expect)
        for name, (patterns, expect) in anchors.items()
    }
    fields: dict = {}
    confidence, bboxes = {}, {}
    for name in ("invoice_no", "invoice_date", "due_date", "po_ref_no"):
        raw, confidence[name], bboxes[name] = field_value(values[name])
        if name.endswith("date") and raw:
            fields[name] = parse_id_date(raw)
        else:
            fields[name] = _clean_reference(raw)
    for name in ("subtotal_dpp", "tax_ppn", "total_amount"):
        raw, confidence[name], bboxes[name] = field_value(values[name])
        fields[name] = parse_idr_amount(raw)
    fields["currency"] = "IDR" if re.search(r"\b(?:RP|IDR)\b", full_text, re.IGNORECASE) else None
    fields["field_confidence"] = confidence
    fields["field_bbox"] = bboxes
    return fields


def _clean_reference(value: str | None) -> str | None:
    if not value:
        return None
    return value.strip(" :#-\t")[:100] or None
