import * as React from 'react'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { LogOut } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '#/components/ui/button'
import { Spinner } from '#/components/ui/spinner'
import { authClient } from '#/lib/auth-client'
import { errorMessage } from '#/lib/format'

export function LogoutButton({
  showLabel = false,
  className,
}: {
  showLabel?: boolean
  className?: string
}) {
  const navigate = useNavigate()
  const router = useRouter()
  const [pending, setPending] = React.useState(false)

  async function handleLogout() {
    setPending(true)
    try {
      await authClient.signOut()
      await router.invalidate()
      await navigate({ to: '/login' })
    } catch (error) {
      toast.error(errorMessage(error, 'Gagal keluar. Coba lagi.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size={showLabel ? 'default' : 'icon'}
      className={
        showLabel
          ? `h-12 w-full justify-start gap-2 ${className ?? ''}`
          : `size-12 ${className ?? ''}`
      }
      onClick={handleLogout}
      disabled={pending}
      aria-label={showLabel ? undefined : 'Keluar'}
      title={showLabel ? undefined : 'Keluar'}
    >
      {pending ? (
        <Spinner aria-hidden="true" />
      ) : (
        <LogOut className="size-5" aria-hidden="true" />
      )}
      {showLabel ? (
        <span className="group-data-[collapsible=icon]:hidden">Keluar</span>
      ) : null}
    </Button>
  )
}
