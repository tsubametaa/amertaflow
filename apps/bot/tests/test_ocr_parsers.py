from app.services.ocr.parsers.base import parse_id_date, parse_idr_amount
from app.services.ocr.parsers.faktur_pajak import parse_faktur_pajak
from app.services.ocr.parsers.invoice import parse_invoice
from app.services.ocr.validator import validate_documents


def test_parse_indonesian_and_international_amounts() -> None:
    assert parse_idr_amount("Rp 1.250.000,00") == 1_250_000.0
    assert parse_idr_amount("1,250,000.50") == 1_250_000.5
    assert parse_idr_amount("1250000") == 1_250_000.0


def test_parse_indonesian_month_abbreviations() -> None:
    assert parse_id_date("18 Agu 2026") == "2026-08-18"
    assert parse_id_date("2 Mei 2026") == "2026-05-02"
    assert parse_id_date("9 Okt 2026") == "2026-10-09"
    assert parse_id_date("31 Des 2026") == "2026-12-31"


def test_math_mismatch_requires_auditor_review() -> None:
    documents = {
        "invoice": [
            {
                "fields": {"subtotal_dpp": 1000, "tax_ppn": 110, "total_amount": 1300, "field_confidence": {}},
                "avg_confidence": 0.95,
            }
        ]
    }
    result = validate_documents(documents, ["invoice"], [], 0.95)
    assert result["needs_auditor_review"] is True
    assert "MATH_MISMATCH_DPP_PPN_TOTAL" in result["audit_flags"]


def test_missing_critical_invoice_field_cannot_be_vouched_clean() -> None:
    documents = {
        "invoice": [{"fields": {"total_amount": 1000}, "avg_confidence": 0.95}]
    }
    result = validate_documents(documents, ["invoice"], [], 0.95)
    assert result["needs_auditor_review"] is True
    assert "MISSING_CRITICAL_FIELD:invoice:invoice_no" in result["audit_flags"]


def test_invoice_parser_extracts_total_and_numeric_fields() -> None:
    parsed = parse_invoice("DPP: Rp 100.000\nPPN: Rp 11.000\nGRAND TOTAL: Rp 111.000")
    assert parsed["subtotal_dpp"] == 100_000
    assert parsed["tax_ppn"] == 11_000
    assert parsed["total_amount"] == 111_000


def test_faktur_pajak_uses_real_ocr_confidence_and_bbox_for_nsfp() -> None:
    text = "010.002-26.12345678\nDPP: Rp 100.000\nPPN: Rp 11.000\nTOTAL: Rp 111.000"
    boxes = [
        [[10, 10], [200, 10], [200, 30], [10, 30]],
        [[10, 40], [200, 40], [200, 60], [10, 60]],
        [[10, 70], [200, 70], [200, 90], [10, 90]],
        [[10, 100], [200, 100], [200, 120], [10, 120]],
    ]
    parsed = parse_faktur_pajak(text, boxes=boxes, scores=[0.72, 0.99, 0.99, 0.99])
    assert parsed["nsfp"] == "010.002-26.12345678"
    assert parsed["field_confidence"]["nsfp"] == 0.72
    assert parsed["field_bbox"]["nsfp"] == [10.0, 10.0, 200.0, 30.0]
    validation = validate_documents(
        {"faktur_pajak": [{"fields": parsed, "avg_confidence": 0.92}]},
        ["faktur_pajak"],
        [],
        0.92,
    )
    assert validation["needs_auditor_review"] is True
    assert "LOW_FIELD_CONFIDENCE" in validation["audit_flags"]


def test_invoice_parser_handles_tilted_scan_and_split_separator_tokens() -> None:
    lines = ["INVOICE NO", ":", "INV-2026-99", "DATE", ":", "18-Aug-26", "TOTAL", "Rp", "78.500.000,00"]
    # Simulate ~1.5 deg scan tilt (slope = +0.025): right tokens sit lower than left tokens.
    boxes = [
        [[100, 100], [220, 103], [220, 123], [100, 120]],
        [[230, 103], [240, 103], [240, 123], [230, 123]],
        [[250, 104], [400, 108], [400, 128], [250, 124]],
        [[100, 150], [180, 152], [180, 172], [100, 170]],
        [[190, 152], [200, 152], [200, 172], [190, 172]],
        [[210, 153], [340, 156], [340, 176], [210, 173]],
        [[560, 464], [650, 466], [650, 486], [560, 484]],
        [[1100, 477], [1140, 478], [1140, 498], [1100, 497]],
        [[1224, 480], [1390, 484], [1390, 504], [1224, 500]],
    ]
    parsed = parse_invoice("\n".join(lines), boxes=boxes, scores=[0.99] * len(lines))
    assert parsed["invoice_no"] == "INV-2026-99"
    assert parsed["invoice_date"] == "2026-08-18"
    assert parsed["total_amount"] == 78_500_000.0
