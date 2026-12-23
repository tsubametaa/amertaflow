from decimal import Decimal, InvalidOperation

import numpy as np
from scipy.stats import chisquare


BENFORD_PROBS = np.array([np.log10(1 + 1 / digit) for digit in range(1, 10)])


def _first_significant_digit(value: float) -> int | None:
    try:
        digits = Decimal(str(abs(value))).normalize().as_tuple().digits
    except (InvalidOperation, ValueError):
        return None
    return next((digit for digit in digits if digit), None)


def run_benford_test(amounts: list[float] | np.ndarray) -> dict:
    values = np.asarray(amounts, dtype=float)
    values = values[np.isfinite(values) & (values != 0)]
    if len(values) < 50:
        return {"applicable": False, "reason": "Populasi terlalu kecil (< 50 baris)"}
    first_digits = [_first_significant_digit(value) for value in values]
    first_digits = np.asarray([digit for digit in first_digits if digit], dtype=int)
    if len(first_digits) < 50:
        return {"applicable": False, "reason": "Tidak cukup angka valid untuk uji Benford"}
    observed = np.asarray([(first_digits == digit).sum() for digit in range(1, 10)], dtype=float)
    expected = BENFORD_PROBS * len(first_digits)
    statistic, p_value = chisquare(f_obs=observed, f_exp=expected)
    return {
        "applicable": True,
        "chi2_stat": round(float(statistic), 4),
        "p_value": round(float(p_value), 6),
        "deviation_detected": bool(p_value < 0.05),
        "observed_pct": np.round(observed / len(first_digits) * 100, 2).tolist(),
        "expected_pct": np.round(BENFORD_PROBS * 100, 2).tolist(),
    }
