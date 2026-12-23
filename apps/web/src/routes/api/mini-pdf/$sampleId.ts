import { createFileRoute } from '@tanstack/react-router'

import { auth } from '#/lib/auth'
import { formatDateId, formatRupiah } from '#/lib/format'
import { DOCUMENT_LABELS } from '#/features/sampling'
import type { DocumentType } from '#/features/sampling'
import {
  SIGNOFF_LABELS,
  VOUCHING_STATUS_LABELS,
  paperDocumentPresence,
} from '#/features/vouching'
import type { VouchingStatus } from '#/features/vouching'

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function renderHtml(data: {
  clientName: string
  fiscalYear: number
  paper: {
    sampleId: string
    counterparty: string
    transactionDate: string
    accountType: string
    selectedDocTypes: string[]
    glAmount: number
    vouchedAmount: number | null
    variance: number | null
    vouchingStatus: string
    signoffStatus: string
  }
}): string {
  const { clientName, fiscalYear, paper } = data
  const docs = paper.selectedDocTypes
    .map((doc, index) => {
      const present = paperDocumentPresence(
        {
          sampleId: paper.sampleId,
          vouchingStatus: paper.vouchingStatus as VouchingStatus,
          selectedDocTypes: paper.selectedDocTypes as DocumentType[],
        },
        index,
      )
      const label =
        DOCUMENT_LABELS[doc as keyof typeof DOCUMENT_LABELS] ?? doc
      return `<li><span>${escapeHtml(label)}</span><strong>${
        present ? 'Tersedia' : 'Belum ditemukan'
      }</strong></li>`
    })
    .join('')

  const statusLabel =
    VOUCHING_STATUS_LABELS[
      paper.vouchingStatus as keyof typeof VOUCHING_STATUS_LABELS
    ] ?? paper.vouchingStatus
  const signoffLabel =
    SIGNOFF_LABELS[paper.signoffStatus as keyof typeof SIGNOFF_LABELS] ??
    paper.signoffStatus

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Mini-PDF ${escapeHtml(paper.sampleId)} - ${escapeHtml(clientName)}</title>
<style>
  body { font-family: "Plus Jakarta Sans", Arial, sans-serif; color: #111827; margin: 24px; line-height: 1.5; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  h2 { font-size: 14px; margin: 24px 0 8px; }
  p { margin: 0 0 8px; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { border: 1px solid #d1d5db; padding: 8px; text-align: left; }
  th { background: #f3f4f6; width: 35%; }
  ul { list-style: none; padding: 0; margin: 0; font-size: 13px; }
  li { display: flex; justify-content: space-between; border-bottom: 1px solid #e5e7eb; padding: 8px 0; }
  .actions { margin-bottom: 16px; }
  button { height: 48px; padding: 0 16px; font-size: 14px; cursor: pointer; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  @media print { .actions { display: none; } body { margin: 0; } }
</style>
</head>
<body>
<div class="actions"><button type="button" onclick="window.print()">Cetak Dokumen</button></div>
<h1>Kertas Kerja Vouching - ${escapeHtml(paper.sampleId)}</h1>
<p>${escapeHtml(clientName)} - Tahun buku ${fiscalYear}</p>
<table>
  <tbody>
    <tr><th>Rekanan</th><td>${escapeHtml(paper.counterparty)}</td></tr>
    <tr><th>Tanggal Transaksi</th><td>${escapeHtml(formatDateId(paper.transactionDate))}</td></tr>
    <tr><th>Akun Audit</th><td>${escapeHtml(paper.accountType)}</td></tr>
    <tr><th>Nominal GL</th><td class="num">${escapeHtml(formatRupiah(paper.glAmount))}</td></tr>
    <tr><th>Nilai Vouching</th><td class="num">${
      paper.vouchedAmount === null
        ? 'Belum ada bukti'
        : escapeHtml(formatRupiah(paper.vouchedAmount))
    }</td></tr>
    <tr><th>Selisih</th><td class="num">${
      paper.variance === null ? '-' : escapeHtml(formatRupiah(paper.variance))
    }</td></tr>
    <tr><th>Status Vouching</th><td>${escapeHtml(statusLabel)}</td></tr>
    <tr><th>Status Sign-off</th><td>${escapeHtml(signoffLabel)}</td></tr>
  </tbody>
</table>
<h2>Kelengkapan Dokumen KKA</h2>
<ul>${docs}</ul>
<script>window.addEventListener('load', function () { window.print() })</script>
</body>
</html>`
}

export const Route = createFileRoute('/api/mini-pdf/$sampleId')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const session = await auth.api.getSession({
          headers: request.headers,
        })
        if (!session) {
          return new Response('Unauthorized', { status: 401 })
        }
        const url = new URL(request.url)
        const segments = url.pathname.split('/')
        const sampleId = decodeURIComponent(segments[segments.length - 1] ?? '')
        const engagementId = url.searchParams.get('engagementId') ?? ''
        if (!sampleId || !engagementId) {
          return new Response('Permintaan tidak valid', { status: 400 })
        }
        try {
          const { getMiniPdfData } = await import('#/features/vouching/server')
          const data = await getMiniPdfData(
            session.user.id,
            engagementId,
            decodeURIComponent(sampleId),
          )
          if (!data) {
            return new Response('Kertas kerja tidak ditemukan', { status: 404 })
          }
          return new Response(renderHtml(data), {
            status: 200,
            headers: {
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-store',
            },
          })
        } catch {
          return new Response('Gagal memuat kertas kerja', { status: 500 })
        }
      },
    },
  },
})
