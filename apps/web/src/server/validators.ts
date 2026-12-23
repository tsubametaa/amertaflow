const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function requireRecord(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Format permintaan tidak valid.')
  }
  return input as Record<string, unknown>
}

export function requireUuid(value: unknown, label: string): string {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new Error(`${label} tidak valid.`)
  }
  return value
}

export function requireText(
  value: unknown,
  label: string,
  min = 1,
  max = 200,
): string {
  if (typeof value !== 'string') {
    throw new Error(`${label} wajib diisi.`)
  }
  const trimmed = value.trim()
  if (trimmed.length < min || trimmed.length > max) {
    throw new Error(`${label} harus ${min} sampai ${max} karakter.`)
  }
  return trimmed
}

export function requireNumber(
  value: unknown,
  label: string,
  options: { min?: number; max?: number; integer?: boolean } = {},
): number {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : Number.NaN
  if (!Number.isFinite(num)) {
    throw new Error(`${label} harus berupa angka.`)
  }
  if (options.integer && !Number.isInteger(num)) {
    throw new Error(`${label} harus bilangan bulat.`)
  }
  if (options.min !== undefined && num < options.min) {
    throw new Error(`${label} minimal ${options.min}.`)
  }
  if (options.max !== undefined && num > options.max) {
    throw new Error(`${label} maksimal ${options.max}.`)
  }
  return num
}

export function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') {
    throw new Error(`${label} tidak valid.`)
  }
  return value
}

export function requireEnum<T extends string>(
  value: unknown,
  label: string,
  allowed: readonly T[],
): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new Error(`${label} tidak valid.`)
  }
  return value as T
}

export function requireStringArray(
  value: unknown,
  label: string,
  allowed?: readonly string[],
): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new Error(`${label} tidak valid.`)
  }
  const list = value as string[]
  if (allowed && list.some((item) => !allowed.includes(item))) {
    throw new Error(`${label} tidak valid.`)
  }
  return list
}
