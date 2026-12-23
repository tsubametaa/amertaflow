import { AlertCircle, FileSearch } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '#/components/ui/alert'
import { Button } from '#/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '#/components/ui/card'
import { Checkbox } from '#/components/ui/checkbox'
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { Spinner } from '#/components/ui/spinner'
import { Switch } from '#/components/ui/switch'
import { formatRupiah } from '#/lib/format'
import {
  ACCOUNT_DOCUMENT_PROFILES,
  ACCOUNT_OPTIONS,
  DOCUMENT_LABELS,
  MAX_RANDOM_SAMPLE_SIZE,
  SAMPLING_COPY,
} from '../constants'
import type { AccountType, DocumentType, SamplingOptions } from '../types'

interface SamplingFormProps {
  options: SamplingOptions
  performanceMateriality: number | null
  pending: boolean
  error: string | null
  onChangeAccount: (accountType: AccountType) => void
  onToggleDoc: (doc: DocumentType, checked: boolean) => void
  onChangeSwitch: (
    field: 'includeIncomplete' | 'includeAnomaly',
    value: boolean,
  ) => void
  onChangeRandomSize: (value: string) => void
  onRun: () => void
}

export function SamplingForm({
  options,
  performanceMateriality,
  pending,
  error,
  onChangeAccount,
  onToggleDoc,
  onChangeSwitch,
  onChangeRandomSize,
  onRun,
}: SamplingFormProps) {
  const profileDocs = ACCOUNT_DOCUMENT_PROFILES[options.accountType]

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onRun()
  }

  return (
    <Card className="gap-4 p-4 md:p-6">
      <CardHeader className="gap-2">
        <CardTitle>
          <h2 className="text-base font-medium">Parameter Sampling</h2>
        </CardTitle>
        <CardDescription className="text-sm leading-6">
          {performanceMateriality
            ? `Ambang PM aktif: ${formatRupiah(performanceMateriality)}.`
            : 'Materialitas belum disimpan, sistem memakai PM default Rp 150.000.000.'}
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="sampling-account">Akun Audit</FieldLabel>
              <Select
                value={options.accountType}
                onValueChange={(value) =>
                  onChangeAccount(value as AccountType)
                }
                disabled={pending}
              >
                <SelectTrigger id="sampling-account">
                  <SelectValue placeholder="Pilih akun" />
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNT_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <FieldSet className="gap-2">
              <FieldLegend variant="label">
                Dokumen PBC yang Diminta
              </FieldLegend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {profileDocs.map((doc) => {
                  const id = `sampling-doc-${doc}`
                  const checked = options.selectedDocTypes.includes(doc)
                  return (
                    <label
                      key={doc}
                      htmlFor={id}
                      className="flex min-h-12 min-w-0 cursor-pointer items-center gap-2 rounded-md border p-2 text-sm leading-5"
                    >
                      <Checkbox
                        id={id}
                        checked={checked}
                        disabled={pending}
                        onCheckedChange={(value) =>
                          onToggleDoc(doc, value === true)
                        }
                      />
                      <span className="min-w-0 break-words">
                        {DOCUMENT_LABELS[doc]}
                      </span>
                    </label>
                  )
                })}
              </div>
              <FieldDescription className="text-xs">
                Pilih dokumen yang akan diminta ke klien. Sampel dengan
                dokumen tidak lengkap diprioritaskan bila sakelar aktif.
              </FieldDescription>
            </FieldSet>

            <div className="grid grid-cols-1 gap-2">
              <div className="flex min-h-12 items-center justify-between gap-4 rounded-md border p-2">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="sampling-incomplete" className="leading-5">
                    Prioritas Dokumen Tidak Lengkap
                  </Label>
                  <p className="text-xs leading-4 text-muted-foreground">
                    Pilih transaksi yang kehilangan dokumen PBC terpilih.
                  </p>
                </div>
                <Switch
                  id="sampling-incomplete"
                  checked={options.includeIncomplete}
                  disabled={pending}
                  onCheckedChange={(value) =>
                    onChangeSwitch('includeIncomplete', value)
                  }
                />
              </div>
              <div className="flex min-h-12 items-center justify-between gap-4 rounded-md border p-2">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="sampling-anomaly" className="leading-5">
                    Prioritas Anomali
                  </Label>
                  <p className="text-xs leading-4 text-muted-foreground">
                    Transaksi akhir pekan, nominal bulat besar, dan nilai
                    mendekati PM.
                  </p>
                </div>
                <Switch
                  id="sampling-anomaly"
                  checked={options.includeAnomaly}
                  disabled={pending}
                  onCheckedChange={(value) =>
                    onChangeSwitch('includeAnomaly', value)
                  }
                />
              </div>
            </div>

            <Field>
              <FieldLabel htmlFor="sampling-random">
                Jumlah Sampel Acak Tambahan
              </FieldLabel>
              <Input
                id="sampling-random"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_RANDOM_SAMPLE_SIZE}
                value={String(options.randomSampleSize)}
                disabled={pending}
                onChange={(event) => onChangeRandomSize(event.target.value)}
              />
              <FieldDescription className="text-xs">
                Isi 0 bila tidak ingin menambah sampel acak di luar prioritas.
              </FieldDescription>
            </Field>
          </FieldGroup>

          {error ? (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <AlertTitle>Sampling belum dapat dijalankan</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <Button type="submit" className="h-12 w-full" disabled={pending}>
            {pending ? (
              <>
                <Spinner aria-hidden="true" />
                {SAMPLING_COPY.running}
              </>
            ) : (
              <>
                <FileSearch aria-hidden="true" />
                {SAMPLING_COPY.run}
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
