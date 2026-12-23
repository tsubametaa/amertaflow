import { useSyncExternalStore, type CSSProperties } from "react"
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"

const MOBILE_QUERY = "(max-width: 767px)"
const TOAST_DURATION = 4000

function subscribeMobile(onChange: () => void) {
  const query = window.matchMedia(MOBILE_QUERY)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

const isMobileSnapshot = () => window.matchMedia(MOBILE_QUERY).matches
const isDesktopOnServer = () => false

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()
  const isMobile = useSyncExternalStore(
    subscribeMobile,
    isMobileSnapshot,
    isDesktopOnServer
  )
  const { position, duration = TOAST_DURATION, style, ...rest } = props

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      position={position ?? (isMobile ? "top-right" : "bottom-right")}
      duration={duration}
      offset={{ top: 24, right: 24, bottom: 24, left: 24 }}
      mobileOffset={{ top: 16, right: 16, bottom: 16, left: 16 }}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
          "--toast-duration": `${duration}ms`,
          ...style,
        } as CSSProperties
      }
      {...rest}
    />
  )
}

export { Toaster }
