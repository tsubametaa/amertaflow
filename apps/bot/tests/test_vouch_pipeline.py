from types import SimpleNamespace

import cv2
import numpy as np
import pymupdf

from app.services.ocr.engine import run_ocr
from app.services.ocr.pipeline import _deep_region, _merge_document_fields, process_vouch_bundle
from app.services.ocr.triage import _capped_ocr, _scan_region


def _synthetic_bundle() -> bytes:
    document = pymupdf.open()
    page = document.new_page()
    page.insert_textbox(
        pymupdf.Rect(50, 50, 500, 320),
        "INVOICE\nINVOICE NO: INV-001\nDATE: 18/08/2026\nPO No: PO-001\n"
        "DPP: Rp 100.000\nPPN: Rp 11.000\nGRAND TOTAL: Rp 111.000",
    )
    page = document.new_page()
    page.insert_textbox(
        pymupdf.Rect(50, 50, 500, 320),
        "SURAT JALAN\nP.O. 123\nPEMBAYARAN CASH\nNO. POLISI B 1234 ABC\nDITERIMA OLEH GUDANG",
    )
    page = document.new_page()
    page.insert_textbox(
        pymupdf.Rect(50, 50, 500, 320),
        "LAMPIRAN DOKUMEN TAMBAHAN TANPA JUDUL YANG DAPAT DIKENALI AUDITOR",
    )
    data = document.tobytes()
    document.close()
    return data


def test_triage_recognizes_at_most_25_detected_boxes() -> None:
    boxes = []
    for index in range(30):
        x, y = 5 + index % 6 * 20, 5 + index // 6 * 20
        boxes.append([[x, y], [x + 8, y], [x + 8, y + 8], [x, y + 8]])
    image = cv2.imencode(".png", np.zeros((120, 160), dtype=np.uint8))[1].tobytes()

    class FakeEngine:
        recognition_calls = 0

        def __call__(self, _image, **options):
            if options["use_rec"] is False:
                return SimpleNamespace(boxes=boxes, txts=None, scores=None)
            self.recognition_calls += 1
            return SimpleNamespace(boxes=None, txts=["text"], scores=[0.9])

    engine = FakeEngine()
    result = _capped_ocr(engine, image)
    assert len(result.txts) == 25
    assert engine.recognition_calls == 25


def test_pipeline_processes_mixed_digital_and_scanned_pages_in_memory(monkeypatch) -> None:
    import app.services.ocr.pipeline as pipeline
    import app.services.ocr.triage as triage

    lines = [
        "INVOICE",
        "INVOICE NO: INV-SCAN",
        "DPP: Rp 100.000",
        "PPN: Rp 11.000",
        "GRAND TOTAL: Rp 111.000",
    ]
    boxes = [
        [[10, 5 + index * 20], [120, 5 + index * 20], [120, 15 + index * 20], [10, 15 + index * 20]]
        for index in range(len(lines))
    ]

    class FakeEngine:
        recognition_index = 0

        def __call__(self, _image, **options):
            if options.get("use_rec") is False:
                return SimpleNamespace(boxes=boxes, txts=None, scores=None)
            if options.get("use_det") is False:
                text = lines[self.recognition_index]
                self.recognition_index += 1
                return SimpleNamespace(boxes=None, txts=[text], scores=[0.99])
            return SimpleNamespace(boxes=boxes, txts=lines, scores=[0.99] * len(lines))

    engine = FakeEngine()
    monkeypatch.setattr(triage, "get_ocr_engine", lambda: engine)
    monkeypatch.setattr(pipeline, "get_ocr_engine", lambda: engine)
    document = pymupdf.open()
    page = document.new_page()
    page.insert_textbox(pymupdf.Rect(50, 50, 500, 320), "INVOICE\nINVOICE NO: INV-DIGITAL\nGRAND TOTAL: 111000")
    page = document.new_page()
    image = cv2.imencode(".png", np.full((500, 700, 3), 255, dtype=np.uint8))[1].tobytes()
    page.insert_image(pymupdf.Rect(40, 40, 550, 790), stream=image)
    content = document.tobytes()
    document.close()

    result, mini_pdf = pipeline.process_vouch_bundle(content, "mixed.pdf", "S-2", "inventory", ["invoice"], "job-2")
    assert result["file_meta"]["digital_pages"] == 1
    assert result["file_meta"]["scanned_pages"] == 1
    assert result["triage_summary"]["matched_pages"] == [1, 2]
    assert len(result["extracted_documents"]["invoice"]) == 2
    assert result["extracted_documents"]["invoice"][0]["fields"]["invoice_no"] == "INV-DIGITAL"
    assert result["extracted_documents"]["invoice"][1]["fields"]["invoice_no"] == "INV-SCAN"
    assert result["document_totals"]["invoice"] == 222_000
    subset = pymupdf.open(stream=mini_pdf, filetype="pdf")
    try:
        assert len(subset) == 2
    finally:
        subset.close()


def test_pipeline_filters_pages_and_builds_mini_pdf_in_memory() -> None:
    result, mini_pdf = process_vouch_bundle(
        _synthetic_bundle(), "bundle.pdf", "S-1", "inventory", ["invoice"], "job-1"
    )
    assert result["triage_summary"]["matched_pages"] == [1]
    assert result["triage_summary"]["review_pages"] == [3]
    assert result["triage_summary"]["skipped_page_count"] == 1
    assert result["extracted_documents"]["invoice"][0]["fields"]["total_amount"] == 111_000
    assert result["document_totals"]["invoice"] == 111_000
    assert result["validation"]["vouching_status"] == "NEEDS_AUDITOR_REVIEW"
    assert "UNCLASSIFIED_PAGES_PRESENT" in result["validation"]["audit_flags"]
    mini = pymupdf.open(stream=mini_pdf, filetype="pdf")
    try:
        assert len(mini) == 2
        assert "INVOICE" in mini[0].get_text()
        assert "LAMPIRAN" in mini[1].get_text()
    finally:
        mini.close()


def test_run_ocr_resets_stateful_engine_params_between_calls() -> None:
    class StatefulRapidOcrMock:
        def __init__(self) -> None:
            self.use_det = True
            self.use_cls = True
            self.use_rec = True
            self.text_score = 0.5
            self.box_thresh = 0.5
            self.unclip_ratio = 1.6

        def __call__(self, _image, **kwargs):
            for key, value in kwargs.items():
                if value is not None:
                    setattr(self, key, value)
            return SimpleNamespace(
                use_det=self.use_det,
                use_rec=self.use_rec,
                unclip_ratio=self.unclip_ratio,
                text_score=self.text_score,
            )

    engine = StatefulRapidOcrMock()
    run_ocr(engine, b"crop", use_det=False, use_rec=True, use_cls=False, unclip_ratio=2.2, text_score=0.4)
    assert engine.use_det is False
    full = run_ocr(engine, b"page", use_cls=True)
    assert full.use_det is True
    assert full.use_rec is True
    assert full.unclip_ratio == 1.6
    assert full.text_score == 0.5


def test_scan_region_records_rendered_pixel_height() -> None:
    document = pymupdf.open()
    page = document.new_page(width=400, height=600)
    clip = pymupdf.Rect(0, 0, 400, 200)

    class SimpleEngine:
        def __call__(self, _image, **options):
            if options.get("use_rec") is False:
                return SimpleNamespace(boxes=[[[10, 10], [100, 10], [100, 30], [10, 30]]], txts=None, scores=None)
            return SimpleNamespace(
                boxes=[[[10, 10], [100, 10], [100, 30], [10, 30]]],
                txts=["INVOICE COMMERCIAL DOCUMENT HEADER"],
                scores=[0.98],
            )

    try:
        region = _scan_region(page, clip, page.rect, SimpleEngine())
    finally:
        document.close()
    # 200 PDF pt at 90 DPI == 250 pixels (not 200 points)
    assert region["height"] == 250.0


def test_multipage_merge_preserves_first_invoice_no_and_merges_confidence() -> None:
    merged: dict = {}
    _merge_document_fields(
        merged,
        {
            "invoice_no": "INV-PAGE-1",
            "invoice_date": "2026-08-18",
            "total_amount": None,
            "field_confidence": {"invoice_no": 0.97, "invoice_date": 0.96},
            "field_bbox": {"invoice_no": [1, 2, 3, 4]},
        },
    )
    _merge_document_fields(
        merged,
        {
            "invoice_no": "NOISE-PAGE-2",
            "total_amount": 111_000.0,
            "field_confidence": {"invoice_no": 0.50, "total_amount": 0.95},
            "field_bbox": {"invoice_no": [9, 9, 9, 9], "total_amount": [5, 6, 7, 8]},
        },
    )
    assert merged["invoice_no"] == "INV-PAGE-1"
    assert merged["total_amount"] == 111_000.0
    assert merged["field_confidence"]["invoice_no"] == 0.97
    assert merged["field_confidence"]["total_amount"] == 0.95
    assert merged["field_bbox"]["invoice_no"] == [1, 2, 3, 4]
    assert merged["field_bbox"]["total_amount"] == [5, 6, 7, 8]


def test_skipped_low_confidence_page_does_not_fail_clean_selected_doc(monkeypatch) -> None:
    import app.services.ocr.pipeline as pipeline

    def fake_triage(_page, page_index: int, engine=None):
        if page_index == 0:
            return {
                "page_index": 0,
                "source_mode": "digital",
                "regions": [{
                    "text": "INVOICE\nINVOICE NO: INV-001\nDPP: Rp 100.000\nPPN: Rp 11.000\nGRAND TOTAL: Rp 111.000",
                    "boxes": [],
                    "scores": [],
                    "bbox": [0, 0, 500, 700],
                    "height": 700.0,
                    "confidence": 0.99,
                    "source_mode": "digital",
                    "used_adaptive": False,
                }],
                "text": "INVOICE",
                "confidence": 0.99,
                "orientation": "portrait",
                "elapsed_seconds": 0.01,
            }
        return {
            "page_index": 1,
            "source_mode": "scanned",
            "regions": [{
                "text": "SURAT JALAN\nNO. POLISI B 1234",
                "boxes": [],
                "scores": [],
                "bbox": [0, 0, 500, 700],
                "height": 700.0,
                "confidence": 0.30,
                "source_mode": "scanned",
                "used_adaptive": False,
            }],
            "text": "SURAT JALAN",
            "confidence": 0.30,
            "orientation": "portrait",
            "elapsed_seconds": 0.01,
        }

    monkeypatch.setattr(pipeline, "triage_page", fake_triage)
    doc = pymupdf.open()
    doc.new_page()
    doc.new_page()
    raw = doc.tobytes()
    doc.close()

    result, _ = pipeline.process_vouch_bundle(raw, "clean.pdf", "S-3", "inventory", ["invoice"], "job-3")
    assert result["validation"]["vouching_status"] == "VOUCHED_CLEAN"
    assert result["validation"]["needs_auditor_review"] is False


def test_deep_region_uses_adaptive_ocr_when_initial_pass_is_weak(monkeypatch) -> None:
    import app.services.ocr.pipeline as pipeline

    adaptive_called = {"count": 0}

    class WeakEngine:
        def __call__(self, _image, **_options):
            return SimpleNamespace(boxes=[], txts=[], scores=[])

    def fake_adaptive(_engine, image_bytes: bytes, force_orientation: bool = False):
        adaptive_called["count"] += 1
        out = SimpleNamespace(
            boxes=[[[10, 10], [100, 10], [100, 30], [10, 30]]],
            txts=["GRAND TOTAL: Rp 111.000"],
            scores=[0.96],
        )
        return out, image_bytes, 200.0

    monkeypatch.setattr(pipeline, "get_ocr_engine", lambda: WeakEngine())
    monkeypatch.setattr(pipeline, "adaptive_ocr_with_image", fake_adaptive)
    doc = pymupdf.open()
    page = doc.new_page()
    try:
        region = _deep_region(
            page,
            {"bbox": [0, 0, 200, 200], "deep_bbox": [0, 0, 200, 200], "used_adaptive": False},
            "scanned",
        )
    finally:
        doc.close()
    assert adaptive_called["count"] == 1
    assert "GRAND TOTAL" in region["text"]
    assert region["confidence"] == 0.96


def test_bundle_splits_multiple_invoices_and_reconciles_against_single_po() -> None:
    doc = pymupdf.open()
    p1 = doc.new_page()
    p1.insert_textbox(
        pymupdf.Rect(50, 50, 500, 320),
        "INVOICE\nINVOICE NO: INV-A\nPO NO: PO-BATCH-1\nDPP: Rp 50.000.000\nPPN: Rp 5.500.000",
    )
    p2 = doc.new_page()
    p2.insert_textbox(
        pymupdf.Rect(50, 50, 500, 320),
        "ITEM 1 10 PCS 25.000.000\nITEM 2 10 PCS 25.000.000\nGRAND TOTAL: Rp 55.500.000",
    )
    p3 = doc.new_page()
    p3.insert_textbox(
        pymupdf.Rect(50, 50, 500, 320),
        "INVOICE\nINVOICE NO: INV-B\nPO NO: PO-BATCH-1\nDPP: Rp 100.000.000\nPPN: Rp 11.000.000\nGRAND TOTAL: Rp 111.000.000",
    )
    p4 = doc.new_page()
    p4.insert_textbox(
        pymupdf.Rect(50, 50, 500, 320),
        "PURCHASE ORDER\nPO NO: PO-BATCH-1\nDATE: 10/08/2026\nGRAND TOTAL: Rp 166.500.000",
    )
    raw = doc.tobytes()
    doc.close()

    result, _ = process_vouch_bundle(
        raw, "batch.pdf", "S-BATCH", "inventory", ["invoice", "purchase_order"], "job-batch"
    )
    invoices = result["extracted_documents"]["invoice"]
    assert len(invoices) == 2
    assert invoices[0]["pages"] == [1, 2]
    assert invoices[0]["fields"]["invoice_no"] == "INV-A"
    assert invoices[0]["fields"]["total_amount"] == 55_500_000.0
    assert invoices[0]["math_valid"] is True
    assert invoices[1]["pages"] == [3]
    assert invoices[1]["fields"]["invoice_no"] == "INV-B"
    assert invoices[1]["fields"]["total_amount"] == 111_000_000.0
    assert invoices[1]["math_valid"] is True
    assert result["document_totals"]["invoice"] == 166_500_000.0
    assert result["document_totals"]["purchase_order"] == 166_500_000.0
    assert result["validation"]["vouching_status"] == "VOUCHED_CLEAN"


def test_consecutive_pages_with_repeated_header_and_same_invoice_no_merge() -> None:
    doc = pymupdf.open()
    p1 = doc.new_page()
    p1.insert_textbox(
        pymupdf.Rect(50, 50, 500, 320),
        "INVOICE\nINVOICE NO: INV-SAME\nDATE: 18/08/2026\nDPP: Rp 100.000",
    )
    p2 = doc.new_page()
    p2.insert_textbox(
        pymupdf.Rect(50, 50, 500, 320),
        "INVOICE\nINVOICE NO: INV-SAME\nPPN: Rp 11.000\nGRAND TOTAL: Rp 111.000",
    )
    raw = doc.tobytes()
    doc.close()

    result, _ = process_vouch_bundle(raw, "same.pdf", "S-SAME", "inventory", ["invoice"], "job-same")
    invoices = result["extracted_documents"]["invoice"]
    assert len(invoices) == 1
    assert invoices[0]["pages"] == [1, 2]
    assert invoices[0]["fields"]["invoice_no"] == "INV-SAME"
    assert invoices[0]["fields"]["total_amount"] == 111_000.0
    assert invoices[0]["math_valid"] is True
