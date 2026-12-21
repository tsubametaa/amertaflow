from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field, model_validator


class AuditAccountType(str, Enum):
    """Akun yang diaudit — tiap akun punya karakteristik dokumen pendukung berbeda."""

    REVENUE = "revenue"
    INVENTORY = "inventory"
    COGS = "cogs"
    FIXED_ASSETS = "fixed_assets"
    OPERATING_EXPENSES = "operating_expenses"
    ACCOUNTS_PAYABLE = "accounts_payable"
    ACCOUNTS_RECEIVABLE = "accounts_receivable"
    OTHER = "other"


class DocumentType(str, Enum):
    """Jenis dokumen yang bisa ada dalam 1 bundle file klien."""

    INVOICE = "invoice"
    FAKTUR_PAJAK = "faktur_pajak"
    PURCHASE_ORDER = "purchase_order"
    REQUEST_ORDER = "request_order"
    BAST = "bast"
    AGREEMENT = "agreement"
    DELIVERY_ORDER = "delivery_order"
    GOODS_RECEIPT_NOTE = "goods_receipt_note"
    SALES_ORDER = "sales_order"
    BANK_STATEMENT = "bank_statement"
    JOURNAL_VOUCHER = "journal_voucher"
    OTHER = "other"


# Referensi default dokumen per akun (auditor tetap bebas mencentang/memilih dokumen mana saja yang ingin di-vouching)
ACCOUNT_DOCUMENT_PROFILES: dict[AuditAccountType, list[DocumentType]] = {
    AuditAccountType.INVENTORY: [
        DocumentType.INVOICE,
        DocumentType.FAKTUR_PAJAK,
        DocumentType.PURCHASE_ORDER,
        DocumentType.REQUEST_ORDER,
        DocumentType.BAST,
        DocumentType.AGREEMENT,
        DocumentType.DELIVERY_ORDER,
        DocumentType.GOODS_RECEIPT_NOTE,
    ],
    AuditAccountType.REVENUE: [
        DocumentType.INVOICE,
        DocumentType.FAKTUR_PAJAK,
        DocumentType.SALES_ORDER,
        DocumentType.DELIVERY_ORDER,
        DocumentType.BAST,
        DocumentType.AGREEMENT,
        DocumentType.BANK_STATEMENT,
    ],
    AuditAccountType.COGS: [
        DocumentType.INVOICE,
        DocumentType.FAKTUR_PAJAK,
        DocumentType.PURCHASE_ORDER,
        DocumentType.DELIVERY_ORDER,
        DocumentType.GOODS_RECEIPT_NOTE,
        DocumentType.JOURNAL_VOUCHER,
    ],
    AuditAccountType.FIXED_ASSETS: [
        DocumentType.INVOICE,
        DocumentType.FAKTUR_PAJAK,
        DocumentType.PURCHASE_ORDER,
        DocumentType.BAST,
        DocumentType.AGREEMENT,
        DocumentType.BANK_STATEMENT,
    ],
    AuditAccountType.OPERATING_EXPENSES: [
        DocumentType.INVOICE,
        DocumentType.FAKTUR_PAJAK,
        DocumentType.REQUEST_ORDER,
        DocumentType.AGREEMENT,
        DocumentType.BANK_STATEMENT,
        DocumentType.JOURNAL_VOUCHER,
    ],
    AuditAccountType.ACCOUNTS_PAYABLE: [
        DocumentType.INVOICE,
        DocumentType.FAKTUR_PAJAK,
        DocumentType.PURCHASE_ORDER,
        DocumentType.DELIVERY_ORDER,
        DocumentType.BANK_STATEMENT,
    ],
    AuditAccountType.ACCOUNTS_RECEIVABLE: [
        DocumentType.INVOICE,
        DocumentType.FAKTUR_PAJAK,
        DocumentType.DELIVERY_ORDER,
        DocumentType.BANK_STATEMENT,
    ],
    AuditAccountType.OTHER: [
        DocumentType.INVOICE,
        DocumentType.FAKTUR_PAJAK,
        DocumentType.JOURNAL_VOUCHER,
        DocumentType.OTHER,
    ],
}


class BenchmarkType(str, Enum):
    PBT = "profit_before_tax"
    REVENUE = "total_revenue"
    TOTAL_ASSETS = "total_assets"
    TOTAL_EQUITY = "total_equity"
    TOTAL_EXPENSES = "total_expenses"


class MaterialityInput(BaseModel):
    """
    Materialitas ditentukan oleh auditor sendiri (SA 320):
    - mode='manual_amount': auditor memasukkan angka OM, PM, dan Clearly Trivial hasil hitungannya langsung.
    - mode='benchmark_calculator': auditor memilih benchmark, nilai benchmark, dan persentase sesuai professional judgment.
    """

    mode: Literal["manual_amount", "benchmark_calculator"] = "manual_amount"

    # Mode 1: Input angka langsung dari kertas kerja perencanaan auditor
    overall_materiality: float | None = Field(default=None, gt=0)
    performance_materiality: float | None = Field(default=None, gt=0)
    clearly_trivial: float | None = Field(default=None, ge=0)

    # Mode 2: Kalkulator berbasis benchmark & persentase pilihan auditor
    benchmark_type: BenchmarkType | None = None
    benchmark_value: float | None = Field(default=None, gt=0)
    om_pct: float | None = Field(default=None, gt=0, le=100, description="Persentase OM dari benchmark (mis. 5.0 untuk 5% PBT)")
    pm_pct_of_om: float | None = Field(default=None, gt=0, le=100, description="Persentase PM dari OM (umumnya 50-75%)")
    trivial_pct_of_om: float | None = Field(default=None, ge=0, le=100, description="Persentase Clearly Trivial dari OM (umumnya 3-5%)")

    judgment_rationale: str | None = Field(
        default=None,
        description="Catatan pertimbangan profesional auditor atas pemilihan benchmark & persentase (SA 230 / SA 320)",
    )

    @model_validator(mode="after")
    def validate_mode_fields(self) -> "MaterialityInput":
        if self.mode == "manual_amount":
            if (
                self.overall_materiality is None
                or self.performance_materiality is None
                or self.clearly_trivial is None
            ):
                raise ValueError(
                    "mode='manual_amount' membutuhkan overall_materiality, performance_materiality, dan clearly_trivial."
                )
        else:
            if (
                self.benchmark_type is None
                or self.benchmark_value is None
                or self.om_pct is None
                or self.pm_pct_of_om is None
                or self.trivial_pct_of_om is None
            ):
                raise ValueError(
                    "mode='benchmark_calculator' membutuhkan benchmark_type, benchmark_value, om_pct, pm_pct_of_om, dan trivial_pct_of_om."
                )
        return self

    def resolve_thresholds(self) -> dict[str, float]:
        if self.mode == "manual_amount":
            om = float(self.overall_materiality)  # type: ignore[arg-type]
            pm = float(self.performance_materiality)  # type: ignore[arg-type]
            trivial = float(self.clearly_trivial)  # type: ignore[arg-type]
        else:
            om = round(float(self.benchmark_value) * (float(self.om_pct) / 100.0), 2)  # type: ignore[arg-type]
            pm = round(om * (float(self.pm_pct_of_om) / 100.0), 2)  # type: ignore[arg-type]
            trivial = round(om * (float(self.trivial_pct_of_om) / 100.0), 2)  # type: ignore[arg-type]
        return {
            "overall_materiality": om,
            "performance_materiality": pm,
            "clearly_trivial": trivial,
        }


class SamplingRequest(BaseModel):
    """
    Request untuk Otomasi Sampling Audit (SA 315, SA 320, SA 530):
    1. Prioritas utama: transaksi material (>= PM / nilai signifikan)
    2. Prioritas utama: transaksi dengan dokumen pendukung tidak lengkap
    3. Prioritas risiko: transaksi anomali (red flags ala MindBridge)
    4. Tambahan kecil: sedikit sampel acak untuk populasi sisa di bawah PM
    """

    account_type: AuditAccountType = Field(..., description="Akun yang diuji (mis. inventory, revenue, fixed_assets)")
    gl_file_path: str = Field(..., description="Path ke file GL CSV/Parquet di folder data/")
    materiality: MaterialityInput
    selected_doc_types: list[DocumentType] = Field(
        ...,
        min_length=1,
        description="Daftar jenis dokumen yang dipilih auditor untuk diuji pada akun ini (mis. invoice, faktur_pajak, purchase_order)",
    )
    prioritize_incomplete_docs: bool = Field(
        default=True,
        description="Prioritaskan transaksi yang dokumen pendukung wajibnya tidak lengkap ke daftar sampel",
    )
    include_anomaly_flags: bool = Field(
        default=True,
        description="Sertakan transaksi dengan anomali risiko tinggi (Benford, duplicate, split invoice, weekend posting)",
    )
    additional_random_sample_size: int = Field(
        default=5,
        ge=0,
        description="Porsi kecil sampel tambahan secara acak untuk populasi sisa non-material (di bawah PM)",
    )


class IntegrityVerifyRequest(BaseModel):
    document_id: str = Field(..., description="ID dokumen atau nomor transaksi")
    sha256_hash: str = Field(..., description="Hash SHA-256 hex dari doksli / payload IoT")
    po_number: str | None = Field(default=None, description="Nomor PO untuk pencocokan log IoT")
    transaction_date: str | None = Field(default=None, description="Tanggal transaksi (YYYY-MM-DD)")
