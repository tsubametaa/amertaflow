import type {
  AccountType,
  DocumentType,
  SampleTier,
} from './types'

export const ACCOUNT_OPTIONS: { value: AccountType; label: string }[] = [
  { value: 'revenue', label: 'Pendapatan' },
  { value: 'inventory', label: 'Persediaan' },
  { value: 'cogs', label: 'Harga Pokok Penjualan' },
  { value: 'fixed_assets', label: 'Aset Tetap' },
  { value: 'operating_expenses', label: 'Beban Operasional' },
  { value: 'accounts_payable', label: 'Utang Usaha' },
  { value: 'accounts_receivable', label: 'Piutang Usaha' },
  { value: 'other', label: 'Akun Lain' },
]

export const ACCOUNT_TYPES = ACCOUNT_OPTIONS.map((option) => option.value)

export const ACCOUNT_LABELS: Record<AccountType, string> = Object.fromEntries(
  ACCOUNT_OPTIONS.map((option) => [option.value, option.label]),
) as Record<AccountType, string>

export const DOCUMENT_LABELS: Record<DocumentType, string> = {
  invoice: 'Invoice',
  faktur_pajak: 'Faktur Pajak',
  purchase_order: 'Purchase Order',
  request_order: 'Request Order',
  bast: 'BAST',
  agreement: 'Perjanjian',
  delivery_order: 'Surat Jalan',
  goods_receipt_note: 'Tanda Terima Barang',
  sales_order: 'Sales Order',
  bank_statement: 'Rekening Koran',
  journal_voucher: 'Bukti Jurnal',
  other: 'Dokumen Lain',
}

export const DOCUMENT_TYPES = Object.keys(
  DOCUMENT_LABELS,
) as DocumentType[]

export const ACCOUNT_DOCUMENT_PROFILES: Record<AccountType, DocumentType[]> = {
  inventory: [
    'invoice',
    'faktur_pajak',
    'purchase_order',
    'request_order',
    'bast',
    'agreement',
    'delivery_order',
    'goods_receipt_note',
  ],
  revenue: [
    'invoice',
    'faktur_pajak',
    'sales_order',
    'delivery_order',
    'bast',
    'agreement',
    'bank_statement',
  ],
  cogs: [
    'invoice',
    'faktur_pajak',
    'purchase_order',
    'delivery_order',
    'goods_receipt_note',
    'journal_voucher',
  ],
  fixed_assets: [
    'invoice',
    'faktur_pajak',
    'purchase_order',
    'bast',
    'agreement',
    'bank_statement',
  ],
  operating_expenses: [
    'invoice',
    'faktur_pajak',
    'request_order',
    'agreement',
    'bank_statement',
    'journal_voucher',
  ],
  accounts_payable: [
    'invoice',
    'faktur_pajak',
    'purchase_order',
    'delivery_order',
    'bank_statement',
  ],
  accounts_receivable: [
    'invoice',
    'faktur_pajak',
    'delivery_order',
    'bank_statement',
  ],
  other: ['invoice', 'faktur_pajak', 'journal_voucher', 'other'],
}

export const ACCOUNT_COUNTERPARTIES: Record<AccountType, string[]> = {
  inventory: [
    'PT Sumber Makmur',
    'CV Anugerah Bahan',
    'PT Prima Kemasan',
    'UD Sinar Jaya',
  ],
  revenue: [
    'PT Andalan Retail',
    'CV Bumi Niaga',
    'PT Karya Distribusi',
    'Toko Sahabat',
  ],
  cogs: [
    'PT Pangan Nusantara',
    'CV Mitra Bahan',
    'PT Kemasan Prima',
    'PT Sumber Makmur',
  ],
  fixed_assets: [
    'PT Mesin Andalan',
    'CV Teknik Utama',
    'PT Properti Sentosa',
    'PT Kendaraan Niaga',
  ],
  operating_expenses: [
    'PT Energi Kota',
    'CV Kantor Sarana',
    'PT Logistik Cepat',
    'PT Komunikasi Nusantara',
  ],
  accounts_payable: [
    'PT Sumber Makmur',
    'CV Anugerah Bahan',
    'PT Kemasan Prima',
    'PT Logistik Cepat',
  ],
  accounts_receivable: [
    'PT Andalan Retail',
    'CV Bumi Niaga',
    'PT Karya Distribusi',
    'Toko Sahabat',
  ],
  other: [
    'PT Sentra Umum',
    'CV Aneka Usaha',
    'PT Lintas Niaga',
    'Yayasan Karya',
  ],
}

export const ACCOUNT_BASE_AMOUNT: Record<AccountType, number> = {
  inventory: 650_000_000,
  revenue: 900_000_000,
  cogs: 700_000_000,
  fixed_assets: 1_200_000_000,
  operating_expenses: 300_000_000,
  accounts_payable: 550_000_000,
  accounts_receivable: 600_000_000,
  other: 200_000_000,
}

export const TIER_LABELS: Record<SampleTier, string> = {
  1: 'Material Tinggi',
  2: 'Dokumen Tidak Lengkap',
  3: 'Risiko Anomali',
  4: 'Sampel Acak Tambahan',
}

export const TIER_BADGE_VARIANT: Record<
  SampleTier,
  'destructive' | 'warning' | 'info' | 'secondary'
> = {
  1: 'destructive',
  2: 'warning',
  3: 'info',
  4: 'secondary',
}

export const POPULATION_SIZE = 24
export const DEFAULT_RANDOM_SAMPLE_SIZE = 5
export const MAX_RANDOM_SAMPLE_SIZE = 25
export const DEFAULT_PERFORMANCE_MATERIALITY = 150_000_000

export const SAMPLING_COPY = {
  title: 'Sampling SA 315/530',
  description:
    'Pilih akun dan dokumen PBC, lalu jalankan otomasi sampling berbasis prioritas risiko.',
  run: 'Jalankan Otomasi Sampling',
  running: 'Menyusun sampel...',
  emptyTitle: 'Belum ada hasil sampling',
  emptyDescription:
    'Atur parameter di atas lalu jalankan otomasi untuk melihat sampel PBC.',
} as const
