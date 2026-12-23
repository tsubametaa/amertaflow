from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field, model_validator

from .common import AuditAccountType, DocumentType


class BenchmarkType(str, Enum):
    """Benchmark values accepted by the materiality calculator."""

    PROFIT_BEFORE_TAX = "profit_before_tax"
    TOTAL_REVENUE = "total_revenue"
    TOTAL_ASSETS = "total_assets"
    TOTAL_EQUITY = "total_equity"
    TOTAL_EXPENSES = "total_expenses"

class MaterialityInput(BaseModel):
    mode: Literal["manual_amount", "benchmark_calculator"] = "manual_amount"
    overall_materiality: float | None = Field(default=None, gt=0)
    performance_materiality: float | None = Field(default=None, gt=0)
    clearly_trivial: float | None = Field(default=None, ge=0)
    benchmark_type: Literal[
        "profit_before_tax",
        "total_revenue",
        "total_assets",
        "total_equity",
        "total_expenses",
    ] | None = None
    benchmark_value: float | None = Field(default=None, gt=0)
    om_pct: float | None = Field(default=None, gt=0, le=100)
    pm_pct_of_om: float | None = Field(default=None, gt=0, le=100)
    trivial_pct_of_om: float | None = Field(default=None, ge=0, le=100)
    judgment_rationale: str | None = None

    @model_validator(mode="after")
    def validate_thresholds(self) -> "MaterialityInput":
        if self.mode == "manual_amount":
            values = (self.overall_materiality, self.performance_materiality, self.clearly_trivial)
            if any(value is None for value in values):
                raise ValueError("manual_amount membutuhkan OM, PM, dan clearly_trivial.")
        else:
            values = (
                self.benchmark_type,
                self.benchmark_value,
                self.om_pct,
                self.pm_pct_of_om,
                self.trivial_pct_of_om,
            )
            if any(value is None for value in values):
                raise ValueError("benchmark_calculator membutuhkan benchmark dan semua persentase.")
        thresholds = self.resolve_thresholds()
        if not 0 <= thresholds["clearly_trivial"] < thresholds["performance_materiality"] <= thresholds["overall_materiality"]:
            raise ValueError("Wajib memenuhi 0 <= clearly_trivial < PM <= OM.")
        return self

    def resolve_thresholds(self) -> dict[str, float]:
        if self.mode == "manual_amount":
            om = float(self.overall_materiality or 0)
            pm = float(self.performance_materiality or 0)
            trivial = float(self.clearly_trivial or 0)
        else:
            om = round(float(self.benchmark_value or 0) * float(self.om_pct or 0) / 100, 2)
            pm = round(om * float(self.pm_pct_of_om or 0) / 100, 2)
            trivial = round(om * float(self.trivial_pct_of_om or 0) / 100, 2)
        return {"overall_materiality": om, "performance_materiality": pm, "clearly_trivial": trivial}

class SamplingRequest(BaseModel):
    account_type: AuditAccountType
    gl_file_path: str = Field(..., description="Path CSV/Parquet relatif terhadap folder data/.")
    materiality: MaterialityInput
    selected_doc_types: list[DocumentType] = Field(..., min_length=1)
    prioritize_incomplete_docs: bool = True
    include_anomaly_flags: bool = True
    additional_random_sample_size: int = Field(default=5, ge=0)

class SamplingResponse(BaseModel):
    status: str = "completed"
    account_type: AuditAccountType
    resolved_materiality: dict[str, float]
    total_population: int
    selected_count: int
    coverage_pct: float
    samples: list[dict]
    benford_test: dict
