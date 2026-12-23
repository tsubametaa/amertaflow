def _numeric(fields: dict, *names: str) -> float | None:
    for name in names:
        value = fields.get(name)
        if isinstance(value, (int, float)):
            return float(value)
    return None


def _sum_field(docs: list[dict], *names: str) -> float | None:
    values = [_numeric(doc["fields"], *names) for doc in docs]
    present = [value for value in values if value is not None]
    return round(sum(present), 2) if present else None


def validate_documents(
    documents: dict[str, list[dict]],
    selected_doc_types: list[str],
    review_pages: list[int],
    avg_confidence: float,
) -> dict:
    found = {doc_type for doc_type, docs in documents.items() if docs}
    missing = sorted(set(selected_doc_types) - found)
    flags: list[str] = []
    if missing:
        flags.extend(f"MISSING_{doc_type.upper()}" for doc_type in missing)
    if review_pages:
        flags.append("UNCLASSIFIED_PAGES_PRESENT")

    required_fields = {
        "invoice": ("invoice_no", "total_amount"),
        "faktur_pajak": ("nsfp", "dpp", "ppn", "total_amount"),
        "purchase_order": ("po_no", "total_amount"),
    }
    for doc_type, doc_list in documents.items():
        for document in doc_list:
            fields = document["fields"]
            for field_name in required_fields.get(doc_type, ()):
                if fields.get(field_name) is None:
                    flags.append(f"MISSING_CRITICAL_FIELD:{doc_type}:{field_name}")
            if doc_type in {"invoice", "faktur_pajak"}:
                dpp = _numeric(fields, "subtotal_dpp", "dpp")
                ppn = _numeric(fields, "tax_ppn", "ppn")
                total = _numeric(fields, "total_amount")
                if dpp is not None and ppn is not None and total is not None:
                    document["math_valid"] = abs(dpp + ppn - total) <= 100
                    if not document["math_valid"]:
                        flags.append("MATH_MISMATCH_DPP_PPN_TOTAL")
            confidences = fields.get("field_confidence", {})
            for field_name, confidence in confidences.items():
                if fields.get(field_name) is not None and confidence < 0.90:
                    flags.append("LOW_FIELD_CONFIDENCE")
            if document["avg_confidence"] < 0.88:
                flags.append("LOW_AVERAGE_CONFIDENCE")

    invoices = documents.get("invoice", [])
    tax_invoices = documents.get("faktur_pajak", [])
    purchase_orders = documents.get("purchase_order", [])
    if invoices and tax_invoices:
        for inv_key, tax_key in (("total_amount", "total_amount"), ("subtotal_dpp", "dpp")):
            left = _sum_field(invoices, inv_key)
            right = _sum_field(tax_invoices, tax_key)
            if left is not None and right is not None and abs(left - right) > 100:
                flags.append("CROSS_DOCUMENT_AMOUNT_MISMATCH")
    if invoices and purchase_orders:
        po_numbers = {
            str(po["fields"].get("po_no")).casefold()
            for po in purchase_orders
            if po["fields"].get("po_no")
        }
        if po_numbers:
            for inv in invoices:
                ref = inv["fields"].get("po_ref_no")
                if ref and str(ref).casefold() not in po_numbers:
                    flags.append("CROSS_DOCUMENT_PO_REFERENCE_MISMATCH")
        inv_total = _sum_field(invoices, "total_amount")
        po_total = _sum_field(purchase_orders, "total_amount")
        if inv_total is not None and po_total is not None and abs(inv_total - po_total) > 100:
            flags.append("CROSS_DOCUMENT_AMOUNT_MISMATCH")

    flags = list(dict.fromkeys(flags))
    review = bool(flags) or avg_confidence < 0.88
    status = "INCOMPLETE_REQUIRED_DOC" if missing else "NEEDS_AUDITOR_REVIEW" if review else "VOUCHED_CLEAN"
    return {
        "vouching_status": status,
        "needs_auditor_review": review,
        "audit_flags": flags,
        "missing_requested_doc_types": missing,
    }
