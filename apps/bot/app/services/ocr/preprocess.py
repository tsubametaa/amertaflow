from typing import Any

from .engine import output_parts, run_ocr


def png_height(image_bytes: bytes, fallback: float = 1.0) -> float:
    """Read PNG pixel height directly from IHDR header without full decode."""
    if len(image_bytes) >= 24 and image_bytes[:8] == b"\x89PNG\r\n\x1a\n":
        height = int.from_bytes(image_bytes[20:24], "big")
        if height > 0:
            return float(height)
    if image_bytes:
        import cv2
        import numpy as np

        image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_GRAYSCALE)
        if image is not None and image.shape[0] > 0:
            return float(image.shape[0])
    return max(fallback, 1.0)


def is_vertical_layout(boxes: list) -> bool:
    dimensions = []
    for box in boxes:
        points = list(box)
        width = max(float(point[0]) for point in points) - min(float(point[0]) for point in points)
        height = max(float(point[1]) for point in points) - min(float(point[1]) for point in points)
        if width > 0 and height > 0:
            dimensions.append((width, height))
    if not dimensions:
        return False
    median_width = sorted(width for width, _ in dimensions)[len(dimensions) // 2]
    median_height = sorted(height for _, height in dimensions)[len(dimensions) // 2]
    return median_height > 2.2 * median_width


def _quality(output: Any) -> tuple[float, float, int]:
    boxes, _, scores = output_parts(output)
    if not scores:
        return 0.0, 0.0, len(boxes)
    avg = sum(scores) / len(scores)
    p10 = sorted(scores)[max(0, int((len(scores) - 1) * 0.1))]
    return avg, p10, len(boxes)


def _encode(image: Any) -> bytes:
    import cv2

    ok, encoded = cv2.imencode(".png", image)
    return encoded.tobytes() if ok else b""


def adaptive_ocr_with_image(
    engine: Any,
    image_bytes: bytes,
    force_orientation: bool = False,
) -> tuple[Any, bytes, float]:
    """Retry weak/rotated images with CLAHE + 90/270 rotations, returning best (output, png, pixel_height)."""
    import cv2
    import numpy as np

    baseline = run_ocr(engine, image_bytes, use_det=True, use_cls=True, use_rec=True)
    avg_score, p10_score, box_count = _quality(baseline)
    if box_count and avg_score >= 0.75 and p10_score >= 0.85 and not force_orientation:
        return baseline, image_bytes, png_height(image_bytes)

    image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_GRAYSCALE)
    if image is None:
        return baseline, image_bytes, png_height(image_bytes)

    candidates: list[tuple[Any, bytes]] = [(baseline, image_bytes)]
    enhanced = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(image)
    if cv2.Laplacian(enhanced, cv2.CV_64F).var() > 1500:
        enhanced = cv2.fastNlMeansDenoising(enhanced, None, 8, 7, 21)

    enhanced_png = _encode(enhanced)
    if enhanced_png:
        enhanced_out = _retry(engine, enhanced_png)
        candidates.append((enhanced_out, enhanced_png))
        enh_avg, _, enh_boxes = _quality(enhanced_out)
        if enh_boxes and enh_avg >= 0.82 and not force_orientation:
            return enhanced_out, enhanced_png, png_height(enhanced_png)
    for rotation in (cv2.ROTATE_90_CLOCKWISE, cv2.ROTATE_90_COUNTERCLOCKWISE):
        rotated_png = _encode(cv2.rotate(enhanced, rotation))
        if rotated_png:
            candidates.append((_retry(engine, rotated_png), rotated_png))

    best_output, best_png = max(
        candidates,
        key=lambda item: (_quality(item[0])[0], _quality(item[0])[2]),
    )
    return best_output, best_png, png_height(best_png)


def adaptive_ocr(engine: Any, image_bytes: bytes, force_orientation: bool = False) -> Any:
    return adaptive_ocr_with_image(engine, image_bytes, force_orientation=force_orientation)[0]


def _retry(engine: Any, image_bytes: bytes) -> Any:
    return run_ocr(
        engine,
        image_bytes,
        use_det=True,
        use_cls=True,
        use_rec=True,
        box_thresh=0.5,
        unclip_ratio=2.2,
        text_score=0.4,
    )
