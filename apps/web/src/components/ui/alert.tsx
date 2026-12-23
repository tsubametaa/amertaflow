import * as React from "react"
import { cn } from "#/lib/utils"

type AlertVariant = "default" | "destructive"

const ALERT_VARIANTS: Record<AlertVariant, string> = {
  default:
    "bg-[color-mix(in_oklch,var(--ring)_10%,transparent)] text-foreground [&>svg]:text-ring",
  destructive:
    "bg-[color-mix(in_oklch,var(--destructive)_12%,transparent)] text-foreground [&>svg]:text-destructive",
}

function Alert({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & { variant?: AlertVariant }) {
  return (
    <div
      data-slot="alert"
      data-variant={variant}
      role={variant === "destructive" ? "alert" : "status"}
      className={cn(
        "relative grid w-full min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-x-4 gap-y-1 rounded-md px-4 py-4 text-sm has-[>svg]:grid-cols-[calc(var(--spacing)*5)_minmax(0,1fr)] [&>svg]:size-5 [&>svg]:shrink-0",
        ALERT_VARIANTS[variant],
        className
      )}
      {...props}
    />
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        "col-start-2 text-sm leading-5 font-medium tracking-tight",
        className
      )}
      {...props}
    />
  )
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        "col-start-2 grid min-w-0 justify-items-start gap-2 text-sm leading-6 break-words text-muted-foreground [&_p]:leading-6",
        className
      )}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription }
