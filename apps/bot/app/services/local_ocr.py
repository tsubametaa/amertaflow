"""Backward-compatible exports for the original local OCR module."""

from .ocr.engine import get_ocr_engine, render_page_png
from .ocr.pipeline import process_vouch_bundle
from .ocr.triage import triage_page

__all__ = ["get_ocr_engine", "process_vouch_bundle", "render_page_png", "triage_page"]
