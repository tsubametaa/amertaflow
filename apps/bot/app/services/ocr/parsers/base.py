import re
from datetime import date
from decimal import Decimal, InvalidOperation
from statistics import median

MONTHS = {
    "JAN": 1, "JANUARI": 1, "JANUARY": 1,
    "FEB": 2, "FEBRUARI": 2, "FEBRUARY": 2,
    "MAR": 3, "MARET": 3, "MARCH": 3,
    "APR": 4, "APRIL": 4,
    "MEI": 5, "MAY": 5,
    "JUN": 6, "JUNI": 6, "JUNE": 6,
    "JUL": 7, "JULI": 7, "JULY": 7,
    "AGU": 8, "AGS": 8, "AGUSTUS": 8, "AUG": 8, "AUGUST": 8,
    "SEP": 9, "SEPT": 9, "SEPTEMBER": 9,
    "OKT": 10, "OCT": 10, "OKTOBER": 10, "OCTOBER": 10,
    "NOV": 11, "NOVEMBER": 11,
    "DES": 12, "DEC": 12, "DESEMBER": 12, "DECEMBER": 12,
}
NUMBER = re.compile(r"[-+]?\d[\d.,]*")
NOISE_TOKENS = {":", "-", "=", "RP", "RP.", "IDR", "USD"}


def parse_idr_amount(value: str | float | None) -> float | None:
    if value is None:
        return None
    text = str(value).strip().replace("Rp", "").replace("IDR", "").replace("rp", "")
    negative = text.startswith("(") and text.endswith(")")
    match = NUMBER.search(text.replace(" ", ""))
    if not match:
        return None
    number = match.group(0)
    last_separator = max(number.rfind("."), number.rfind(","))
    if last_separator >= 0:
        decimal_digits = len(number) - last_separator - 1
        separator_count = number.count(".") + number.count(",")
        if decimal_digits in (1, 2):
            number = number[:last_separator].replace(".", "").replace(",", "") + "." + number[last_separator + 1 :]
        elif separator_count == 1 and decimal_digits > 3:
            return None
        else:
            number = number.replace(".", "").replace(",", "")
    try:
        result = Decimal(number)
    except InvalidOperation:
        return None
    return float(-result if negative else result)


def parse_id_date(value: str | None) -> str | None:
    if not value:
        return None
    text = value.strip().upper()
    iso_match = re.search(r"\b(20\d{2}|19\d{2})[./-](\d{1,2})[./-](\d{1,2})\b", text)
    try:
        if iso_match:
            year, month, day = map(int, iso_match.groups())
            return date(year, month, day).isoformat()
        numeric = re.search(r"\b(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})\b", text)
        if numeric:
            day, month, year = map(int, numeric.groups())
            if year < 100:
                year += 2000 if year < 70 else 1900
            return date(year, month, day).isoformat()
        named = re.search(r"\b(\d{1,2})[\s./-]+([A-Z]+)\.?[\s./-]+(\d{2,4})\b", text)
        if named and named.group(2) in MONTHS:
            day, year = int(named.group(1)), int(named.group(3))
            if year < 100:
                year += 2000 if year < 70 else 1900
            return date(year, MONTHS[named.group(2)], day).isoformat()
    except ValueError:
        return None
    return None


def _bounds(box: object) -> tuple[float, float, float, float] | None:
    try:
        points = list(box)  # type: ignore[arg-type]
        xs = [float(point[0]) for point in points]
        ys = [float(point[1]) for point in points]
        return min(xs), min(ys), max(xs), max(ys)
    except (TypeError, ValueError, IndexError):
        return None


def _estimate_page_slope(boxes: list | None) -> float:
    """Estimate tiny scan tilt (tan theta) from top edges of wide OCR polygons."""
    if not boxes:
        return 0.0
    slopes: list[float] = []
    for box in boxes:
        try:
            pts = list(box)
            dx = float(pts[1][0]) - float(pts[0][0])
            dy = float(pts[1][1]) - float(pts[0][1])
            if dx >= 40 and abs(dy / dx) <= 0.25:
                slopes.append(dy / dx)
        except (TypeError, ValueError, IndexError):
            continue
    return median(slopes) if len(slopes) >= 3 else 0.0


def spatial_rows(text: str, boxes: list | None = None, scores: list[float] | None = None) -> list[list[dict]]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    slope = _estimate_page_slope(boxes)
    raw = []
    for index, line in enumerate(lines):
        bounds = _bounds(boxes[index]) if boxes and index < len(boxes) else None
        x0, y0, x1, y1 = bounds or (0.0, float(index), float(len(line)), float(index + 1))
        yc = (y0 + y1) / 2
        # Deskew vertical coordinate so left labels and right totals stay on the same row.
        yc_aligned = yc - slope * x0
        raw.append({
            "text": line,
            "x0": x0,
            "x1": x1,
            "yc": yc_aligned,
            "height": max(y1 - y0, 1.0),
            "confidence": scores[index] if scores and index < len(scores) else 1.0,
            "bbox": list(bounds) if bounds else None,
        })
    typical_height = median([token["height"] for token in raw]) if raw else 1.0
    rows: list[list[dict]] = []
    for token in sorted(raw, key=lambda item: (item["yc"], item["x0"])):
        row = next((row for row in rows if abs(row[0]["yc"] - token["yc"]) <= 0.85 * typical_height), None)
        if row is None:
            rows.append([])
            row = rows[-1]
        row.append(token)
    for row in rows:
        row.sort(key=lambda item: item["x0"])
    return rows


def _matches_expectation(text: str, expect: str | None) -> bool:
    cleaned = text.strip()
    if not cleaned or cleaned.upper() in NOISE_TOKENS:
        return False
    if expect == "amount":
        return parse_idr_amount(cleaned) is not None
    if expect == "date":
        return parse_id_date(cleaned) is not None
    if expect == "ref":
        return bool(re.search(r"[A-Za-z0-9]", cleaned))
    return True


def find_value_near_anchor(
    rows: list[list[dict]],
    anchor_patterns: list[str],
    expect: str | None = None,
) -> dict | None:
    patterns = [re.compile(pattern, re.IGNORECASE) for pattern in anchor_patterns]
    for row_index, row in enumerate(rows):
        for token_index, token in enumerate(row):
            match = next((pattern.search(token["text"]) for pattern in patterns if pattern.search(token["text"])), None)
            if not match:
                continue
            remainder = token["text"][match.end() :].strip(" :#-\t")
            same_row = ([{**token, "text": remainder}] if remainder else []) + row[token_index + 1 :]
            valid_same_row = [item for item in same_row if _matches_expectation(item["text"], expect)]
            if valid_same_row:
                # For totals on multi-column rows (e.g. Debit + Credit), prefer the rightmost amount.
                value = valid_same_row[-1] if expect == "amount" else valid_same_row[0]
                return {"value": value["text"], "confidence": value["confidence"], "bbox": value["bbox"]}
            if row_index + 1 < len(rows):
                below = rows[row_index + 1]
                valid_below = [item for item in below if _matches_expectation(item["text"], expect)]
                if valid_below:
                    value = (
                        valid_below[-1]
                        if expect == "amount"
                        else min(valid_below, key=lambda item: abs(item["x0"] - token["x0"]))
                    )
                    return {"value": value["text"], "confidence": value["confidence"], "bbox": value["bbox"]}
    return None


def field_value(value: dict | None, fallback: str | None = None) -> tuple[str | None, float, list | None]:
    if value:
        return value["value"], float(value["confidence"]), value["bbox"]
    return fallback, 1.0 if fallback else 0.0, None
