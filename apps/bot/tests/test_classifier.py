from app.services.ocr.classifier import apply_continuations, classify_page


def test_invoice_reference_to_po_is_not_purchase_order() -> None:
    result = classify_page("INVOICE\nPO No: 123\nBILL TO CUSTOMER")
    assert result["label"] == "invoice"


def test_delivery_order_with_po_reference_is_not_purchase_order() -> None:
    result = classify_page("SURAT JALAN\nP.O. 123\nPEMBAYARAN CASH\nDITERIMA OLEH")
    assert result["label"] == "delivery_order"


def test_faktur_pajak_is_not_invoice() -> None:
    result = classify_page("FAKTUR PAJAK\nDASAR PENGENAAN PAJAK\nPPN")
    assert result["label"] == "faktur_pajak"


def test_continuation_inherits_only_selected_previous_document() -> None:
    pages = [{"label": "invoice", "confidence": 0.9}, {"label": "no_new_header", "confidence": 0.0}]
    result = apply_continuations(pages, ["invoice"], ["portrait", "portrait"])
    assert result[1]["label"] == "invoice"
    assert result[1]["inherited"] is True


def test_unreadable_page_is_retained_for_review() -> None:
    assert classify_page("x")["label"] == "unclassified_check"


def test_table_only_middle_page_is_classified_as_continuation() -> None:
    middle = classify_page("ITEM A 10 PCS 1.500.000,00\nITEM B 20 PCS 3.000.000,00")
    assert middle["label"] == "no_new_header"
    pages = [
        {"label": "invoice", "confidence": 0.95},
        {"label": middle["label"], "confidence": 0.0},
    ]
    resolved = apply_continuations(pages, ["invoice"], ["portrait", "portrait"])
    assert resolved[1]["label"] == "invoice"
    assert resolved[1]["inherited"] is True
