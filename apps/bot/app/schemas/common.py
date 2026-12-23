from enum import Enum


class AuditAccountType(str, Enum):
    REVENUE = "revenue"
    INVENTORY = "inventory"
    COGS = "cogs"
    FIXED_ASSETS = "fixed_assets"
    OPERATING_EXPENSES = "operating_expenses"
    ACCOUNTS_PAYABLE = "accounts_payable"
    ACCOUNTS_RECEIVABLE = "accounts_receivable"
    OTHER = "other"

class DocumentType(str, Enum):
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
