import { CircleCheck, Mail, Scale, TriangleAlert } from 'lucide-react'

import { ThemeToggle } from '#/components/layout/ThemeToggle'
import { Button } from '#/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { PasswordInput } from '#/components/ui/password-input'
import { LOGIN_COPY } from '../constants'
import { getEmailDomainStatus, useLoginForm } from '../logic'

export function LoginScreen() {
  const form = useLoginForm()
  const domainStatus = form.emailError
    ? 'none'
    : getEmailDomainStatus(form.email)

  return (
    <div className="flex min-h-dvh flex-col bg-background px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] sm:pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex justify-end">
        <ThemeToggle className="-me-2" />
      </div>

      <div className="flex flex-1 items-center justify-center py-4 sm:py-6">
        <Card className="w-full max-w-md gap-4 p-4 sm:gap-6 sm:p-6">
          <CardHeader className="gap-2">
            <div className="flex size-12 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Scale className="size-5" aria-hidden="true" />
            </div>
            <CardTitle>
              <h1 className="text-2xl font-semibold tracking-tight">
                {LOGIN_COPY.title}
              </h1>
            </CardTitle>
            <CardDescription className="text-sm leading-6">
              {LOGIN_COPY.description}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form className="flex flex-col gap-6" onSubmit={form.submit} noValidate>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col">
                  <div className="flex min-h-12 items-center justify-between gap-4">
                    <label
                      htmlFor="login-email"
                      className="text-sm leading-5 font-medium text-foreground"
                    >
                      Email
                    </label>
                    <button
                      type="button"
                      onClick={form.fillDemo}
                      disabled={form.pending}
                      className="inline-flex min-h-12 items-center rounded-md px-2 -me-2 text-sm leading-5 font-medium text-primary underline-offset-4 outline-none transition-colors hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:pointer-events-none disabled:opacity-50"
                    >
                      {LOGIN_COPY.demoAction}
                    </button>
                  </div>
                  <Input
                    id="login-email"
                    name="email"
                    type="email"
                    size="xl"
                    placeholder="nama@kantor.id"
                    autoComplete="email"
                    leadingIcon={<Mail strokeWidth={1.5} aria-hidden="true" />}
                    value={form.email}
                    onValueChange={form.changeEmail}
                    error={form.emailError}
                    aria-describedby={
                      domainStatus === 'none' ? undefined : 'login-email-domain'
                    }
                    trailing={
                      domainStatus === 'none' ? undefined : (
                        <span
                          id="login-email-domain"
                          className={
                            domainStatus === 'valid'
                              ? 'flex items-center text-success'
                              : 'flex items-center text-warning'
                          }
                        >
                          {domainStatus === 'valid' ? (
                            <CircleCheck
                              className="size-5"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          ) : (
                            <TriangleAlert
                              className="size-5"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          )}
                          <span className="sr-only">
                            {domainStatus === 'valid'
                              ? 'Domain email valid.'
                              : 'Domain email tidak valid.'}
                          </span>
                        </span>
                      )
                    }
                    disabled={form.pending}
                    required
                  />
                </div>

                <div className="flex flex-col gap-4">
                  <PasswordInput
                    id="login-password"
                    name="password"
                    label="Kata Sandi"
                    meter={false}
                    placeholder="Masukkan sandi"
                    autoComplete="current-password"
                    value={form.password}
                    onValueChange={form.changePassword}
                    error={form.passwordError}
                    disabled={form.pending}
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="xl"
                loading={form.pending}
                className="w-full"
              >
                {form.pending ? LOGIN_COPY.submitting : LOGIN_COPY.submit}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
