import * as React from 'react'
import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'

import { authClient } from '#/lib/auth-client'
import { errorMessage } from '#/lib/format'
import { DEMO_EMAIL, DEMO_PASSWORD } from './constants'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DOMAIN_LABEL_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i
const DOMAIN_TLD_PATTERN = /^[a-z]{2,}$/i

export type EmailDomainStatus = 'none' | 'valid' | 'invalid'

export function getEmailDomainStatus(value: string): EmailDomainStatus {
  const trimmed = value.trim()
  const atIndex = trimmed.lastIndexOf('@')
  if (atIndex < 0) return 'none'
  const local = trimmed.slice(0, atIndex)
  const domain = trimmed.slice(atIndex + 1)
  if (!domain) return 'none'
  const hasInvalidLocal = !local || /\s|@/.test(local)
  return hasInvalidLocal || !isValidEmailDomain(domain) ? 'invalid' : 'valid'
}

function isValidEmailDomain(domain: string): boolean {
  const value = domain.trim().toLowerCase()
  if (!value || value.length > 253) return false
  const labels = value.split('.')
  if (labels.length < 2) return false
  if (!labels.every((label) => DOMAIN_LABEL_PATTERN.test(label))) return false
  return DOMAIN_TLD_PATTERN.test(labels[labels.length - 1] ?? '')
}

function validateEmail(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return 'Email wajib diisi.'
  if (!EMAIL_PATTERN.test(trimmed)) return 'Format email tidak valid.'
  const domain = trimmed.slice(trimmed.lastIndexOf('@') + 1)
  if (!isValidEmailDomain(domain)) return 'Domain email tidak valid.'
  return null
}

function validatePassword(value: string): string | null {
  if (!value) return 'Kata sandi wajib diisi.'
  return null
}

function mapLoginError(error: { status?: number; message?: string }): string {
  if (error.status === 401 || /invalid/i.test(error.message ?? '')) {
    return 'Email atau kata sandi salah.'
  }
  if (error.status === 429) {
    return 'Terlalu banyak percobaan masuk. Coba lagi beberapa saat.'
  }
  return 'Gagal masuk. Periksa koneksi lalu coba lagi.'
}

export function useLoginForm() {
  const navigate = useNavigate()
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [emailError, setEmailError] = React.useState<string | null>(null)
  const [passwordError, setPasswordError] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState(false)

  function changeEmail(value: string) {
    setEmail(value)
    setEmailError(null)
  }

  function changePassword(value: string) {
    setPassword(value)
    setPasswordError(null)
  }

  function fillDemo() {
    setEmail(DEMO_EMAIL)
    setPassword(DEMO_PASSWORD)
    setEmailError(null)
    setPasswordError(null)
  }

  function reportLoginError(message: string) {
    toast.error('Gagal masuk', { description: message })
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextEmailError = validateEmail(email)
    const nextPasswordError = validatePassword(password)
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)
    if (nextEmailError || nextPasswordError) return

    setPending(true)
    try {
      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
      })
      if (result.error) {
        reportLoginError(mapLoginError(result.error))
        return
      }
      toast.success('Berhasil masuk', {
        description: 'Membuka halaman penugasan.',
      })
      await navigate({ to: '/engagements' })
    } catch (err) {
      reportLoginError(
        errorMessage(
          err,
          'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.',
        ),
      )
    } finally {
      setPending(false)
    }
  }

  return {
    email,
    password,
    emailError,
    passwordError,
    pending,
    submit,
    fillDemo,
    changeEmail,
    changePassword,
  }
}
