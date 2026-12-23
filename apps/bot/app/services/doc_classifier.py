"""Backward-compatible text classifier entry points."""

from .ocr.classifier import apply_continuations, classify_page, classify_page_text


def filter_pages_for_vouching(pages: list[dict], selected_doc_types: list[str]) -> dict:
    matched, review, skipped = [], [], []
    for index, page in enumerate(pages, 1):
        text = str(page.get("text", page.get("page_text", "")))
        label = page.get("label") or classify_page_text(text)
        item = {**page, "page_index": index, "label": label}
        if label in selected_doc_types:
            matched.append(item)
        elif label == "unclassified_check":
            review.append(item)
        else:
            skipped.append(item)
    return {"matched_pages": matched, "review_pages": review, "skipped_pages": skipped}


__all__ = ["apply_continuations", "classify_page", "classify_page_text", "filter_pages_for_vouching"]
