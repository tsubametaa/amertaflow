import pymupdf


def build_mini_pdf_bytes(src_doc: pymupdf.Document, page_indices: list[int]) -> bytes:
    unique_sorted = sorted({index for index in page_indices if 0 <= index < len(src_doc)})
    if not unique_sorted:
        return b""
    with pymupdf.open() as mini_doc:
        for index in unique_sorted:
            mini_doc.insert_pdf(src_doc, from_page=index, to_page=index)
        return mini_doc.tobytes(garbage=4, deflate=True)
