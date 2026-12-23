import { AlertCircle, Save } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '#/components/ui/alert'
import { Button } from '#/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '#/components/ui/card'
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { Spinner } from '#/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '#/components/ui/tabs'
import { Textarea } from '#/components/ui/textarea'
import {
  BENCHMARK_OPTIONS,
  MATERIALITY_COPY,
  MODE_LABELS,
} from '../constants'
import type {
  BenchmarkType,
  MaterialityDraft,
  MaterialityMode,
} from '../types'

interface MaterialityFormProps {
  draft: MaterialityDraft
  pending: boolean
  error: string | null
  updateField: <K extends keyof MaterialityDraft>(
    field: K,
    value: MaterialityDraft[K],
  ) => void
  changeBenchmark: (type: BenchmarkType) => void
  onSave: () => void
}

function NumberField({
  id,
  label,
  description,
  value,
  disabled,
  onChange,
}: {
  id: string
  label: string
  description: string
  value: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        step="any"
        min={0}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldDescription className="text-xs">{description}</FieldDescription>
    </Field>
  )
}

export function MaterialityForm({
  draft,
  pending,
  error,
  updateField,
  changeBenchmark,
  onSave,
}: MaterialityFormProps) {
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSave()
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Tabs
        value={draft.mode}
        onValueChange={(value) =>
          updateField('mode', value as MaterialityMode)
        }
        className="gap-4"
      >
        <TabsList className="grid h-auto w-full grid-cols-2 gap-2 p-2">
          <TabsTrigger value="manual_amount" className="h-auto min-h-12 px-2 py-2 whitespace-normal">
            {MODE_LABELS.manual_amount}
          </TabsTrigger>
          <TabsTrigger value="benchmark_calculator" className="h-auto min-h-12 px-2 py-2 whitespace-normal">
            {MODE_LABELS.benchmark_calculator}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="manual_amount">
          <Card className="gap-4 p-4 md:p-6">
            <CardHeader className="gap-2">
              <CardTitle>
                <h2 className="text-base font-medium">Ambang Manual</h2>
              </CardTitle>
              <CardDescription className="text-sm leading-6">
                Masukkan nominal OM, PM, dan clearly trivial dalam Rupiah.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup className="gap-4">
                <NumberField
                  id="om-manual"
                  label="Overall Materiality (Rp)"
                  description="Total salah saji yang dapat memengaruhi keputusan pengguna laporan."
                  value={draft.overallMateriality}
                  disabled={pending}
                  onChange={(value) =>
                    updateField('overallMateriality', value)
                  }
                />
                <NumberField
                  id="pm-manual"
                  label="Performance Materiality (Rp)"
                  description="Harus lebih kecil atau sama dengan OM."
                  value={draft.performanceMateriality}
                  disabled={pending}
                  onChange={(value) =>
                    updateField('performanceMateriality', value)
                  }
                />
                <NumberField
                  id="ct-manual"
                  label="Clearly Trivial (Rp)"
                  description="Harus lebih kecil dari PM."
                  value={draft.clearlyTrivial}
                  disabled={pending}
                  onChange={(value) => updateField('clearlyTrivial', value)}
                />
              </FieldGroup>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="benchmark_calculator">
          <Card className="gap-4 p-4 md:p-6">
            <CardHeader className="gap-2">
              <CardTitle>
                <h2 className="text-base font-medium">
                  Kalkulator Benchmark
                </h2>
              </CardTitle>
              <CardDescription className="text-sm leading-6">
                OM dihitung dari nilai benchmark dikali persentase, lalu PM
                dan clearly trivial dihitung dari OM.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel htmlFor="benchmark-type">Benchmark</FieldLabel>
                  <Select
                    value={draft.benchmarkType}
                    onValueChange={(value) =>
                      changeBenchmark(value as BenchmarkType)
                    }
                    disabled={pending}
                  >
                    <SelectTrigger id="benchmark-type">
                      <SelectValue placeholder="Pilih benchmark" />
                    </SelectTrigger>
                    <SelectContent>
                      {BENCHMARK_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldDescription className="text-xs">
                    {
                      BENCHMARK_OPTIONS.find(
                        (option) => option.value === draft.benchmarkType,
                      )?.description
                    }
                  </FieldDescription>
                </Field>

                <NumberField
                  id="benchmark-value"
                  label="Nilai Benchmark (Rp)"
                  description="Angka dasar dari laporan keuangan sebelum dikoreksi."
                  value={draft.benchmarkValue}
                  disabled={pending}
                  onChange={(value) => updateField('benchmarkValue', value)}
                />

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                  <NumberField
                    id="om-pct"
                    label="OM (% benchmark)"
                    description="Persentase diterapkan ke benchmark."
                    value={draft.omPct}
                    disabled={pending}
                    onChange={(value) => updateField('omPct', value)}
                  />
                  <NumberField
                    id="pm-pct"
                    label="PM (% dari OM)"
                    description="Umumnya 50 sampai 75 persen OM."
                    value={draft.pmPctOfOm}
                    disabled={pending}
                    onChange={(value) => updateField('pmPctOfOm', value)}
                  />
                  <NumberField
                    id="ct-pct"
                    label="Clearly Trivial (% OM)"
                    description="Umumnya maksimal 5 persen OM."
                    value={draft.trivialPctOfOm}
                    disabled={pending}
                    onChange={(value) => updateField('trivialPctOfOm', value)}
                  />
                </div>
              </FieldGroup>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card className="gap-4 p-4 md:p-6">
        <CardHeader className="gap-2">
          <CardTitle>
            <h2 className="text-base font-medium">Judgment Rationale</h2>
          </CardTitle>
          <CardDescription className="text-sm leading-6">
            Jelaskan dasar pemilihan ambang dan benchmark sesuai SA 320.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field>
            <FieldLabel htmlFor="judgment-rationale">Catatan Judgment</FieldLabel>
            <Textarea
              id="judgment-rationale"
              value={draft.judgmentRationale}
              onChange={(event) =>
                updateField('judgmentRationale', event.target.value)
              }
              placeholder="Contoh: OM ditetapkan 1% dari pendapatan karena pengguna utama adalah pemegang saham."
              rows={4}
              maxLength={1000}
              disabled={pending}
              className="min-h-24"
            />
          </Field>

          {error ? (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <AlertTitle>Materialitas belum dapat disimpan</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <Button type="submit" className="h-12 w-full md:w-auto" disabled={pending}>
            {pending ? (
              <>
                <Spinner aria-hidden="true" />
                {MATERIALITY_COPY.saving}
              </>
            ) : (
              <>
                <Save aria-hidden="true" />
                {MATERIALITY_COPY.save}
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </form>
  )
}
