import math
import random
from collections import Counter

import numpy as np

from .anomaly_rules import run_benford_test
from .ml_scorer import score_transactions_ml


TIER_NAMES = {
    1: "MATERIAL_HIGH",
    2: "INCOMPLETE_DOCUMENTS",
    3: "ANOMALY_RISK",
    4: "ADDITIONAL_RANDOM_RESIDUAL",
}


def build_audit_sample(
    rows: list[dict],
    account_type: str,
    performance_materiality: float,
    additional_random_sample_size: int = 5,
    include_anomaly_flags: bool = True,
) -> dict:
    if not rows:
        return {
            "samples": [],
            "total_population": 0,
            "coverage_pct": 0.0,
            "benford_test": run_benford_test([]),
        }
    vendor_counts = Counter(str(row.get("counterparty") or "").casefold() for row in rows)
    features = np.asarray(
        [
            [
                math.log1p(abs(float(row["amount"]))),
                float(bool(row["is_weekend"])),
                float(bool(row["is_round_number"])),
                float(row["missing_doc_count"]),
                math.log1p(vendor_counts[str(row.get("counterparty") or "").casefold()]),
                float(bool(row["is_split_suspect"])),
            ]
            for row in rows
        ],
        dtype=float,
    )
    ml_scores = score_transactions_ml(features)
    reasons: list[list[str]] = []
    for index, row in enumerate(rows):
        row_reasons = []
        if row["is_material"]:
            row_reasons.append("MATERIAL_AT_OR_ABOVE_PM")
        if row["missing_doc_types"]:
            row_reasons.extend(f"MISSING_DOC:{doc_type}" for doc_type in row["missing_doc_types"])
        for flag, label in (
            ("is_duplicate", "DUPLICATE_TRANSACTION"),
            ("is_weekend", "WEEKEND_POSTING"),
            ("is_round_number", "ROUND_NUMBER"),
            ("is_split_suspect", "POSSIBLE_SPLIT_TRANSACTION"),
        ):
            if row[flag]:
                row_reasons.append(label)
        if ml_scores[index] >= 70:
            row_reasons.append("ML_HIGH_RISK")
        reasons.append(row_reasons)

    priorities: dict[int, list[int]] = {tier: [] for tier in TIER_NAMES}
    for index, row in enumerate(rows):
        if row["is_material"]:
            priorities[1].append(index)
        elif row["missing_doc_types"]:
            priorities[2].append(index)
        elif include_anomaly_flags and (
            row["is_duplicate"] or row["is_split_suspect"] or ml_scores[index] >= 70
        ):
            priorities[3].append(index)
    selected = {index for values in priorities.values() for index in values}
    residual = [
        index for index, row in enumerate(rows)
        if index not in selected and abs(float(row["amount"])) < performance_materiality
    ]
    priorities[4] = random.Random(42).sample(residual, min(additional_random_sample_size, len(residual)))

    priority_for: dict[int, int] = {}
    for tier, indexes in priorities.items():
        for index in indexes:
            priority_for[index] = tier
    ordered = sorted(priority_for, key=lambda index: (priority_for[index], -abs(float(rows[index]["amount"]))))
    total_value = sum(abs(float(row["amount"])) for row in rows)
    tested_value = sum(abs(float(rows[index]["amount"])) for index in ordered)
    samples = []
    for sample_no, index in enumerate(ordered, 1):
        row = rows[index]
        sample_reasons = reasons[index] or ["ADDITIONAL_RANDOM_SAMPLE"]
        samples.append(
            {
                "sample_no": sample_no,
                "tx_ref_no": row.get("tx_ref_no") or f"row-{index + 1}",
                "account_type": account_type,
                "gl_amount": float(row["amount"]),
                "priority_tier": TIER_NAMES[priority_for[index]],
                "sample_reasons": sample_reasons,
                "missing_doc_types": row["missing_doc_types"],
                "risk_score": float(max(ml_scores[index], min(100, len(sample_reasons) * 15))),
                "coverage_pct": round(tested_value / total_value * 100, 2) if total_value else 0.0,
            }
        )
    return {
        "samples": samples,
        "total_population": len(rows),
        "coverage_pct": round(tested_value / total_value * 100, 2) if total_value else 0.0,
        "benford_test": run_benford_test([float(row["amount"]) for row in rows]),
    }
