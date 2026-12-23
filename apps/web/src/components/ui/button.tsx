"use client";

import { useSyncExternalStore, type ComponentProps } from "react";
import { motion, useReducedMotion, useReducedMotionConfig } from "motion/react";
import { Slot } from "radix-ui";
import { cn } from "#/lib/utils";

const noSubscribe = () => () => {};
/** Reduced motion, read only after hydration so the server and the first client render match. */
function useReduce() {
  const reducedByConfig = useReducedMotionConfig();
  const prefers = Boolean(useReducedMotion() || reducedByConfig);
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  return hydrated && prefers;
}

type ButtonVariant =
  | "default"
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive"
  | "link";
type ButtonSize =
  | "default"
  | "xs"
  | "sm"
  | "lg"
  | "xl"
  | "icon"
  | "icon-xs"
  | "icon-sm"
  | "icon-lg";

type NativeButton = Omit<
  ComponentProps<"button">,
  "onAnimationStart" | "onAnimationEnd" | "onDrag" | "onDragStart" | "onDragEnd"
>;

interface ButtonProps extends NativeButton {
  /** One primary action per view. Destructive is for actions that delete or cannot be undone. */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and prevents clicks while keeping the button width. */
  loading?: boolean;
  /** Merges the button styles onto the single child, e.g. a link. */
  asChild?: boolean;
}

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

const SIZES: Record<ButtonSize, string> = {
  default: "h-12 px-4 [&_svg:not([class*='size-'])]:size-4",
  xs: "h-12 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
  sm: "h-12 gap-2 px-4",
  lg: "h-12 px-6",
  xl: "h-12 gap-2 px-5 text-base leading-6 [&_svg:not([class*='size-'])]:size-5",
  icon: "size-12",
  "icon-xs": "size-12 [&_svg:not([class*='size-'])]:size-4",
  "icon-sm": "size-12",
  "icon-lg": "size-12",
};

const VARIANTS: Record<ButtonVariant, string> = {
  default:
    "bg-[image:var(--grad-primary)] text-primary-foreground shadow-[var(--shadow-btn-primary)] before:bg-primary-foreground active:before:opacity-[0.14]",
  primary:
    "bg-[image:var(--grad-primary)] text-primary-foreground shadow-[var(--shadow-btn-primary)] before:bg-primary-foreground active:before:opacity-[0.14]",
  destructive:
    "bg-[color-mix(in_srgb,var(--destructive)_85%,black)] text-white shadow-xs before:bg-black active:before:opacity-[0.16] dark:bg-[color-mix(in_srgb,var(--destructive)_72%,black)]",
  secondary:
    "bg-secondary text-secondary-foreground shadow-xs before:bg-foreground active:before:opacity-[0.08] hover:bg-secondary/80",
  outline:
    "border border-input bg-background text-foreground shadow-xs before:bg-foreground active:before:opacity-[0.08] hover:bg-accent hover:text-accent-foreground dark:bg-input/30 dark:hover:bg-input/50",
  ghost:
    "text-foreground before:bg-foreground active:before:opacity-[0.1] hover:bg-accent hover:text-accent-foreground",
  link: "text-primary underline-offset-4 hover:underline",
};

function ButtonSpinner({ reduce }: { reduce: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="size-5"
      animate={reduce ? { opacity: [1, 0.4, 1] } : { rotate: 360 }}
      transition={
        reduce
          ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" }
          : { duration: 0.75, repeat: Infinity, ease: "linear" }
      }
    >
      <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path
        d="M17.25 10A7.25 7.25 0 0 0 10 2.75"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </motion.svg>
  );
}

function Button({
  variant = "default",
  size = "default",
  loading = false,
  asChild = false,
  type = "button",
  disabled,
  onClick,
  children,
  className,
  ...rest
}: ButtonProps) {
  const reduce = useReduce();
  const classes = cn(
    "relative isolate inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap outline-none transition-[color,box-shadow,background-color] select-none before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:opacity-0 before:transition-opacity before:duration-150 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 data-[loading]:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
    SIZES[size],
    VARIANTS[variant],
    className,
  );

  if (asChild) {
    return (
      <Slot.Root
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={classes}
        onClick={onClick}
        {...rest}
      >
        {children}
      </Slot.Root>
    );
  }

  return (
    <motion.button
      {...rest}
      type={type}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      disabled={disabled}
      aria-busy={loading || undefined}
      data-loading={loading || undefined}
      onClick={(event) => {
        if (loading) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      whileTap={reduce ? undefined : { scale: disabled || loading ? 1 : 0.97 }}
      transition={spring}
      className={classes}
    >
      <span
        className={cn(
          "inline-flex items-center justify-center gap-[inherit]",
          loading && "opacity-0",
        )}
      >
        {children}
      </span>
      {loading ? (
        <span className="absolute inset-0 grid place-items-center">
          <ButtonSpinner reduce={reduce} />
        </span>
      ) : null}
    </motion.button>
  );
}

export { Button };
