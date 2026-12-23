import * as React from 'react'
import { AlertCircle, Plus } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '#/components/ui/alert'
import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '#/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import { Spinner } from '#/components/ui/spinner'
import { ENGAGEMENTS_COPY } from '../constants'
import type { CreateEngagementInput } from '../types'

interface CreateEngagementDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  creating: boolean
  serverError: string | null
  onSubmit: (input: CreateEngagementInput) => Promise<boolean>
}

export function CreateEngagementDialog({
  open,
  onOpenChange,
  creating,
  serverError,
  onSubmit,
}: CreateEngagementDialogProps) {
  const [clientName, setClientName] = React.useState('')
  const [fiscalYear, setFiscalYear] = React.useState('')
  const [localError, setLocalError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open) return
    setClientName('')
    setFiscalYear(String(new Date().getFullYear()))
    setLocalError(null)
  }, [open])

  const error = localError ?? serverError

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = clientName.trim()
    const year = Number(fiscalYear)
    if (name.length < 2) {
      setLocalError('Nama klien minimal 2 karakter.')
      return
    }
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      setLocalError('Tahun buku harus di antara 2000 dan 2100.')
      return
    }
    setLocalError(null)
    await onSubmit({ clientName: name, fiscalYear: year })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button className="h-12 w-full md:w-auto">
          <Plus aria-hidden="true" />
          {ENGAGEMENTS_COPY.createButton}
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md gap-4 p-4 sm:p-6">
        <DialogHeader className="shrink-0 gap-2 pe-12">
          <DialogTitle>Buat Penugasan</DialogTitle>
          <DialogDescription className="text-sm leading-6">
            Isi nama klien dan tahun buku yang diaudit.
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex min-h-0 flex-col gap-4"
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="min-h-0 flex-auto space-y-4 overflow-y-auto p-2">
            <FieldGroup className="gap-4">
              <Field>
                <FieldLabel htmlFor="engagement-client">Nama Klien</FieldLabel>
                <Input
                  id="engagement-client"
                  value={clientName}
                  onChange={(event) => setClientName(event.target.value)}
                  placeholder="PT Contoh Sejahtera"
                  disabled={creating}
                  maxLength={120}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="engagement-year">Tahun Buku</FieldLabel>
                <Input
                  id="engagement-year"
                  type="number"
                  inputMode="numeric"
                  min={2000}
                  max={2100}
                  value={fiscalYear}
                  onChange={(event) => setFiscalYear(event.target.value)}
                  disabled={creating}
                  required
                />
              </Field>
            </FieldGroup>

            {error ? (
              <Alert variant="destructive">
                <AlertCircle aria-hidden="true" />
                <AlertTitle>Gagal membuat penugasan</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
          </div>

          <DialogFooter className="shrink-0 gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-12"
              onClick={() => onOpenChange(false)}
              disabled={creating}
            >
              Batal
            </Button>
            <Button type="submit" className="h-12" disabled={creating}>
              {creating ? (
                <>
                  <Spinner aria-hidden="true" />
                  Menyimpan...
                </>
              ) : (
                'Simpan Penugasan'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
