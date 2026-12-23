from time import perf_counter
from types import SimpleNamespace
from typing import Any

import pymupdf

from .engine import get_ocr_engine, output_parts, render_page_png, run_ocr
from .preprocess import adaptive_ocr_with_image, is_vertical_layout, png_height


def _digital_region(page: Any, text: str) -> dict:
    rows: dict[tuple[int, int], list[tuple]] = {}
    for word in page.get_text("words"):
        x0, y0, x1, y1, token, block_no, line_no, _ = word
        rows.setdefault((block_no, line_no), []).append((x0, y0, x1, y1, token))
    boxes, lines = [], []
    for words in rows.values():
        words.sort(key=lambda item: item[0])
        boxes.append([[words[0][0], words[0][1]], [words[-1][2], words[0][1]], [words[-1][2], words[0][3]], [words[0][0], words[0][3]]])
        lines.append(" ".join(word[4] for word in words))
    return {
        "text": "\n".join(lines) if lines else text,
        "boxes": boxes,
        "scores": [1.0] * len(boxes),
        "bbox": [0.0, 0.0, float(page.rect.width), float(page.rect.height)],
        "height": float(page.rect.height),
        "confidence": 1.0,
        "source_mode": "digital",
        "used_adaptive": False,
    }


def _image_regions(page: Any) -> list[tuple[Any, Any]]:
    image_info = page.get_image_info()
    page_rect = page.rect
    separate = []
    for image in image_info:
        bbox = pymupdf.Rect(image["bbox"]) & page_rect
        if bbox.is_empty or bbox.get_area() < page_rect.get_area() * 0.12:
            continue
        if all((bbox & known).get_area() < page_rect.get_area() * 0.01 for known in separate):
            separate.append(bbox)
    if len(separate) >= 2:
        return [(bbox, bbox) for bbox in separate]
    if image_info:
        main = max(image_info, key=lambda image: image.get("width", 0) * image.get("height", 0))
        content = pymupdf.Rect(main["bbox"]) & page_rect
        if not content.is_empty:
            crop = pymupdf.Rect(content.x0, content.y0, content.x1, content.y0 + content.height * 0.38)
            return [(crop, content)]
    return [(page_rect, page_rect)]


def _limit_boxes(output: Any, maximum: int = 25) -> tuple[list, list[str], list[float]]:
    boxes, texts, scores = output_parts(output)
    items = []
    for index, box in enumerate(boxes):
        if index >= len(texts):
            continue
        points = list(box)
        top = min(float(point[1]) for point in points)
        area = (max(float(point[0]) for point in points) - min(float(point[0]) for point in points)) * (
            max(float(point[1]) for point in points) - top
        )
        items.append((top, -area, box, texts[index], scores[index] if index < len(scores) else 0.0))
    selected = sorted(items, key=lambda item: (item[0], item[1]))[:maximum]
    selected.sort(key=lambda item: item[0])
    return [item[2] for item in selected], [item[3] for item in selected], [item[4] for item in selected]


def _capped_ocr(engine: Any, image_bytes: bytes) -> Any:
    import cv2
    import numpy as np

    detection = run_ocr(engine, image_bytes, use_det=True, use_rec=False, use_cls=False)
    boxes, _, _ = output_parts(detection)
    image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_GRAYSCALE)
    if not boxes or image is None:
        return run_ocr(engine, image_bytes, use_det=True, use_rec=True, use_cls=False)
    candidates = []
    for box in boxes:
        points = list(box)
        top = min(float(point[1]) for point in points)
        area = (max(float(point[0]) for point in points) - min(float(point[0]) for point in points)) * (
            max(float(point[1]) for point in points) - top
        )
        candidates.append((top, -area, box))
    selected = sorted(candidates, key=lambda item: (item[0], item[1]))[:25]
    output_boxes, texts, scores = [], [], []
    image_height, image_width = image.shape[:2]
    for _, _, box in selected:
        points = list(box)
        x0 = max(0, int(min(float(point[0]) for point in points)) - 2)
        y0 = max(0, int(min(float(point[1]) for point in points)) - 2)
        x1 = min(image_width, int(max(float(point[0]) for point in points)) + 3)
        y1 = min(image_height, int(max(float(point[1]) for point in points)) + 3)
        crop = image[y0:y1, x0:x1]
        if crop.size == 0:
            continue
        recognition = run_ocr(engine, crop, use_det=False, use_rec=True, use_cls=False)
        _, recognized, confidences = output_parts(recognition)
        for index, text in enumerate(recognized):
            output_boxes.append(box)
            texts.append(text)
            scores.append(confidences[index] if index < len(confidences) else 0.0)
    if not texts:
        return run_ocr(engine, image_bytes, use_det=True, use_rec=True, use_cls=False)
    return SimpleNamespace(boxes=output_boxes, txts=texts, scores=scores)


def _scan_region(page: Any, bbox: Any, deep_bbox: Any, engine: Any) -> dict:
    png = render_page_png(page, dpi=90, clip=bbox)
    output = _capped_ocr(engine, png)
    boxes, texts, scores = _limit_boxes(output)
    confidence = sum(scores) / len(scores) if scores else 0.0
    text = "\n".join(texts)
    used_bbox = bbox
    pixel_height = png_height(png, fallback=float(bbox.height))
    p10 = sorted(scores)[max(0, int((len(scores) - 1) * 0.1))] if scores else 0.0
    vertical = is_vertical_layout(boxes)
    used_adaptive = False
    if not boxes or len(text.strip()) < 20 or p10 < 0.85 or confidence < 0.75 or vertical:
        fallback = render_page_png(page, dpi=80, clip=deep_bbox if deep_bbox != page.rect else None)
        output, _, pixel_height = adaptive_ocr_with_image(engine, fallback, force_orientation=vertical)
        used_bbox = deep_bbox
        boxes, texts, scores = _limit_boxes(output)
        confidence = sum(scores) / len(scores) if scores else 0.0
        text = "\n".join(texts)
        used_adaptive = True
    return {
        "text": text,
        "boxes": boxes,
        "scores": scores,
        "bbox": [float(used_bbox.x0), float(used_bbox.y0), float(used_bbox.x1), float(used_bbox.y1)],
        "deep_bbox": [float(deep_bbox.x0), float(deep_bbox.y0), float(deep_bbox.x1), float(deep_bbox.y1)],
        "height": pixel_height,
        "confidence": confidence,
        "source_mode": "scanned",
        "used_adaptive": used_adaptive,
    }


def triage_page(page: Any, page_index: int, engine: Any | None = None) -> dict:
    started = perf_counter()
    digital_text = page.get_text().strip()
    if len(digital_text) >= 30:
        regions = [_digital_region(page, digital_text)]
        source_mode = "digital"
    else:
        engine = engine or get_ocr_engine()
        regions = [_scan_region(page, crop, deep_bbox, engine) for crop, deep_bbox in _image_regions(page)]
        source_mode = "scanned"
    all_text = "\n".join(region["text"] for region in regions)
    confidence = sum(region["confidence"] for region in regions) / max(len(regions), 1)
    return {
        "page_index": page_index,
        "source_mode": source_mode,
        "regions": regions,
        "text": all_text,
        "confidence": confidence,
        "orientation": "landscape" if page.rect.width > page.rect.height else "portrait",
        "elapsed_seconds": round(perf_counter() - started, 4),
    }
