import re
from statistics import median


_TABLE_AMOUNT_RE = re.compile(r"\b\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?\b")


DOC_RULES = {
    "faktur_pajak": {
        "strong_title": ("FAKTUR PAJAK", "KODE DAN NOMOR SERI FAKTUR PAJAK", "E-FAKTUR"),
        "supporting_cue": ("PENGUSAHA KENA PAJAK", "DASAR PENGENAAN PAJAK", "PPN ="),
        "negative_guard": (),
    },
    "purchase_order": {
        "strong_title": ("PURCHASE ORDER", "ORDER PEMBELIAN", "SURAT PESANAN"),
        "supporting_cue": ("SHIP TO", "VENDOR", "DELIVERY DATE", "TERM OF PAYMENT"),
        "negative_guard": ("INVOICE", "SURAT JALAN", "DELIVERY ORDER", "FAKTUR PAJAK"),
    },
    "invoice": {
        "strong_title": ("COMMERCIAL INVOICE", "FAKTUR PENJUALAN", "NOTA TAGIHAN", "INVOICE", "TAGIHAN"),
        "supporting_cue": ("BILL TO", "DUE DATE", "GRAND TOTAL", "SUBTOTAL", "PPN"),
        "negative_guard": ("FAKTUR PAJAK", "PROFORMA INVOICE", "SURAT JALAN"),
    },
    "delivery_order": {
        "strong_title": ("SURAT JALAN", "DELIVERY ORDER", "PACKING LIST"),
        "supporting_cue": ("NO. POLISI", "SUPIR", "PENGIRIM", "DITERIMA OLEH"),
        "negative_guard": ("FAKTUR PAJAK", "INVOICE"),
    },
    "bast": {
        "strong_title": ("BERITA ACARA SERAH TERIMA", "BERITA ACARA PEMERIKSAAN", "BAST"),
        "supporting_cue": ("PIHAK PERTAMA", "PIHAK KEDUA", "MENYERAHKAN"),
        "negative_guard": (),
    },
    "request_order": {
        "strong_title": ("PURCHASE REQUEST", "REQUEST ORDER", "PERMINTAAN PEMBELIAN", "PR NO"),
        "supporting_cue": ("REQUESTED BY", "DEPARTMENT", "NEEDED DATE"),
        "negative_guard": ("PURCHASE ORDER", "INVOICE"),
    },
    "agreement": {
        "strong_title": ("MEMORANDUM OF UNDERSTANDING", "PERJANJIAN", "AGREEMENT", "KONTRAK KERJA"),
        "supporting_cue": ("PASAL 1", "PASAL 2", "PARA PIHAK"),
        "negative_guard": (),
    },
    "bank_statement": {
        "strong_title": (
            "REKENING KORAN", "BUKTI TRANSFER", "BUKTI PEMBAYARAN", "PAYMENT VOUCHER",
            "BUKTI KAS KELUAR", "BUKTI BANK KELUAR",
        ),
        "supporting_cue": ("NO. REKENING", "BENEFICIARY", "BI-FAST", "RTGS", "LLG"),
        "negative_guard": ("FAKTUR PAJAK",),
    },
    "goods_receipt_note": {
        "strong_title": ("GOODS RECEIPT NOTE", "BUKTI PENERIMAAN BARANG", "RECEIVING REPORT"),
        "supporting_cue": ("QUANTITY RECEIVED", "DITERIMA", "GUDANG"),
        "negative_guard": ("INVOICE", "FAKTUR PAJAK"),
    },
    "sales_order": {
        "strong_title": ("SALES ORDER", "ORDER PENJUALAN"),
        "supporting_cue": ("CUSTOMER", "SHIP TO", "ORDER DATE"),
        "negative_guard": ("INVOICE", "SURAT JALAN"),
    },
    "journal_voucher": {
        "strong_title": ("JOURNAL VOUCHER", "BUKTI JURNAL", "JURNAL UMUM"),
        "supporting_cue": ("DEBIT", "KREDIT", "POSTING DATE"),
        "negative_guard": ("INVOICE", "FAKTUR PAJAK"),
    },
}


def _box_bounds(box: object) -> tuple[float, float, float, float] | None:
    try:
        points = list(box)  # type: ignore[arg-type]
        xs = [float(point[0]) for point in points]
        ys = [float(point[1]) for point in points]
        return min(xs), min(ys), max(xs), max(ys)
    except (TypeError, ValueError, IndexError):
        return None


def classify_page(text: str, boxes: list | None = None, crop_height: float = 1.0) -> dict:
    normalized = re.sub(r"\s+", " ", text.upper()).strip()
    lines = [line.strip().upper() for line in text.splitlines() if line.strip()]
    valid_bounds = [_box_bounds(box) for box in boxes or []]
    heights = [bounds[3] - bounds[1] for bounds in valid_bounds if bounds and bounds[3] > bounds[1]]
    median_height = median(heights) if heights else 1.0
    scores = {name: 0.0 for name in DOC_RULES}
    for line_index, line in enumerate(lines):
        bounds = valid_bounds[line_index] if line_index < len(valid_bounds) else None
        top = bounds[1] if bounds else line_index / max(1, len(lines))
        height = bounds[3] - bounds[1] if bounds else median_height
        title_zone = top / max(crop_height, 1) <= 0.55 or height / median_height >= 1.25
        line_weight = 2.5 if title_zone else 1.0
        for name, rule in DOC_RULES.items():
            for phrase in rule["strong_title"]:
                if phrase in line:
                    scores[name] += 10 * line_weight
            if len(line.split()) <= 4 and title_zone:
                for phrase in rule["strong_title"]:
                    if phrase in line:
                        scores[name] += 2.5
            scores[name] += sum(3 for cue in rule["supporting_cue"] if cue in line)
            if any(guard in line for guard in rule["negative_guard"]):
                scores[name] -= 15 * line_weight
    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    best, best_score = ranked[0]
    second_score = ranked[1][1]
    if best_score >= 10 and best_score - second_score >= 5:
        label = best
    elif any(token in normalized for token in ("SUBTOTAL", "GRAND TOTAL", "TOTAL TAGIHAN", "JUMLAH")) or (
        best_score <= 0 and len(lines) >= 2 and len(_TABLE_AMOUNT_RE.findall(normalized)) >= 2
    ):
        label = "no_new_header"
    else:
        label = "unclassified_check"
    return {
        "label": label,
        "score": best_score,
        "confidence": max(0.0, min(1.0, (best_score - second_score) / max(best_score, 1))) if label not in {"no_new_header", "unclassified_check"} else 0.0,
        "candidates": dict(ranked),
        "text": text,
    }


def apply_continuations(pages: list[dict], selected_doc_types: list[str], orientations: list[str]) -> list[dict]:
    consecutive = 0
    for index, current in enumerate(pages):
        if current["label"] != "no_new_header" or index == 0:
            consecutive = 0
            continue
        previous = pages[index - 1]
        if (
            previous["label"] in selected_doc_types
            and orientations[index] == orientations[index - 1]
            and consecutive < 5
        ):
            current["label"] = previous["label"]
            current["confidence"] = previous["confidence"]
            current["inherited"] = True
            consecutive += 1
        else:
            consecutive = 0
    return pages


def classify_page_text(page_text: str) -> str:
    """Legacy text-only classifier entry point."""
    return classify_page(page_text)["label"]
