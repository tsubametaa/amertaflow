import threading
from typing import Any

_ENGINE_LOCK = threading.Lock()
_CALL_LOCK = threading.Lock()
_OCR_SINGLETON: Any | None = None

DEFAULT_TEXT_SCORE = 0.5
DEFAULT_BOX_THRESH = 0.5
DEFAULT_UNCLIP_RATIO = 1.6


def get_ocr_engine() -> Any:
    """Load the local ONNX model once per process."""
    global _OCR_SINGLETON
    if _OCR_SINGLETON is None:
        with _ENGINE_LOCK:
            if _OCR_SINGLETON is None:
                from rapidocr import RapidOCR

                _OCR_SINGLETON = RapidOCR()
    return _OCR_SINGLETON


def render_page_png(page: Any, dpi: int, clip: Any | None = None) -> bytes:
    import pymupdf

    pixmap = page.get_pixmap(
        dpi=dpi,
        colorspace=pymupdf.csGRAY,
        clip=clip,
        alpha=False,
    )
    return pixmap.tobytes("png")


def output_parts(output: Any) -> tuple[list, list[str], list[float]]:
    if output is None:
        return [], [], []
    if isinstance(output, tuple):
        output = output[0]
    raw_boxes = getattr(output, "boxes", None)
    raw_texts = getattr(output, "txts", None)
    raw_scores = getattr(output, "scores", None)
    boxes = list(raw_boxes) if raw_boxes is not None else []
    texts = list(raw_texts) if raw_texts is not None else []
    scores = list(raw_scores) if raw_scores is not None else []
    return boxes, [str(text) for text in texts], [float(score) for score in scores]


def run_ocr(
    engine: Any,
    image_input: Any,
    *,
    use_det: bool = True,
    use_cls: bool = True,
    use_rec: bool = True,
    text_score: float = DEFAULT_TEXT_SCORE,
    box_thresh: float = DEFAULT_BOX_THRESH,
    unclip_ratio: float = DEFAULT_UNCLIP_RATIO,
) -> Any:
    """Serialize RapidOCR calls and pass explicit params to prevent singleton state bleed."""
    with _CALL_LOCK:
        try:
            return engine(
                image_input,
                use_det=use_det,
                use_cls=use_cls,
                use_rec=use_rec,
                text_score=text_score,
                box_thresh=box_thresh,
                unclip_ratio=unclip_ratio,
            )
        except TypeError:
            try:
                return engine(image_input, use_det=use_det, use_cls=use_cls, use_rec=use_rec)
            except TypeError:
                return engine(image_input)
