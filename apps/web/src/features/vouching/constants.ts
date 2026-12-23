import type { SignoffStatus, VouchingStatus } from './types'

export const VOUCHING_STATUSES: VouchingStatus[] = [
  'cocok',
  'selisih',
  'dokumen_kurang',
  'belum_tercatat',
]

export const VOUCHING_STATUS_LABELS: Record<VouchingStatus, string> = {
  cocok: 'Cocok',
  selisih: 'Selisih',
  dokumen_kurang: 'Dokumen Kurang',
  belum_tercatat: 'Belum Tercatat',
}

export const VOUCHING_BADGE_VARIANT: Record<
  VouchingStatus,
  'success' | 'warning' | 'info' | 'destructive'
> = {
  cocok: 'success',
  selisih: 'warning',
  dokumen_kurang: 'info',
  belum_tercatat: 'destructive',
}

export const SIGNOFF_LABELS: Record<SignoffStatus, string> = {
  pending: 'Menunggu review',
  approved: 'Disetujui',
  exception: 'Exception',
}

export const VOUCHING_COPY = {
  title: 'Vouching dan KKA SA 500/230',
  description:
    'Jalankan vouching untuk sampel terbaru, bandingkan angka GL dengan bukti, lalu lakukan sign-off.',
  run: 'Jalankan Vouching (n8n)',
  running: 'Menyiapkan kertas kerja...',
  emptyTitle: 'Vouching belum dijalankan',
  emptyDescription:
    'Klik Jalankan Vouching untuk membuat kertas kerja dari hasil sampling terbaru.',
  noSamplingTitle: 'Belum ada hasil sampling',
  noSamplingDescription:
    'Vouching membutuhkan sampel transaksi. Jalankan otomasi sampling terlebih dahulu.',
  openSampling: 'Buka Sampling',
  detailTitle: 'Detail Kertas Kerja',
  signoff: 'Setujui (Sign-off)',
  exception: 'Tandai Exception',
  openMiniPdf: 'Buka Mini-PDF',
} as const
